import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { useCurrentStore } from '../../../dashboard/useCurrentStore'
import { useMediaQuery } from '../../../dashboard/orders/useMediaQuery'
import { STATUS_FILTERS, useOrderFilters } from '../../../dashboard/orders/orderFilters'
import type { ModeFilter } from '../../../dashboard/orders/orderFilters'
import { useOrderList } from '../../../dashboard/orders/useOrderList'
import { RELATIVE_TICK_MS, usePolling, useNow } from '../../../dashboard/orders/usePolling'
import { errorMessage } from '../../../graphql/errors'
import { formatRelativeTime } from '../../../format'
import { useDocumentTitle } from '../../../i18n/useDocumentTitle'
import OrderDetail from './OrderDetail'
import OrdersList from './OrdersList'

/** How often the list reloads while the tab is visible. */
export const LIST_POLL_MS = 10_000

/** How many extra pages are loaded on its own to find an order of the chosen mode before asking the user to. */
export const MODE_AUTO_LOAD_PAGES = 3

/** "Updated 2 minutes ago" (a time still ahead of the last tick reads "now"). Not a live region (it would be announced as it ticks) and it only moves every few seconds. */
function UpdatedAgo({ updatedAt }: { updatedAt: number }) {
  const { t, i18n } = useTranslation()
  const now = useNow(RELATIVE_TICK_MS)
  return (
    <span className="text-xs text-(--pickaroo-muted)">
      {t('orders.updated', { time: formatRelativeTime(new Date(updatedAt).toISOString(), now, i18n.language) })}
    </span>
  )
}

/** `/app/sucursal/pedidos[/:id]`: the branch orders with filters, auto-refresh and, for one order, its detail and actions. */
function OrdersPage() {
  const { t } = useTranslation()
  const { id } = useParams()
  const { scope, loading: scopeLoading } = useCurrentStore()
  const filters = useOrderFilters()
  const wide = useMediaQuery('(min-width: 1024px)')
  const roomy = useMediaQuery('(min-width: 1280px)')
  useDocumentTitle('meta.dashboardTitle')

  const ready = !scopeLoading && scope.kind !== 'none'
  const list = useOrderList({ storeId: scope.kind === 'store' ? scope.id : null, statuses: filters.statuses, enabled: ready })
  usePolling(() => list.poll(), LIST_POLL_MS, ready)

  const rows = filters.mode === 'all' ? list.rows : list.rows.filter((row) => row.mode === filters.mode)

  // The mode filter runs on what is loaded. When it leaves nothing to see and more pages exist, load a few on its own.
  const scopeKey = `${scope.kind === 'store' ? scope.id : ''}|${filters.status}|${filters.mode}`
  const autoLoads = useRef({ key: scopeKey, count: 0 })
  const [gaveUpOn, setGaveUpOn] = useState<string | null>(null)
  const emptyForMode = ready && filters.mode !== 'all' && !list.loading && !list.error && rows.length === 0 && list.hasMore
  const { loadMore, loadingMore, moreLoads } = list
  // `moreLoads` is a dependency because `loadingMore` may go true and false inside one render, and the chain must go on then.
  useEffect(() => {
    if (autoLoads.current.key !== scopeKey) autoLoads.current = { key: scopeKey, count: 0 }
    const auto = autoLoads.current
    if (!emptyForMode || loadingMore || auto.count >= MODE_AUTO_LOAD_PAGES) return
    auto.count += 1
    void loadMore().then(() => {
      if (auto.count >= MODE_AUTO_LOAD_PAGES) setGaveUpOn(auto.key)
    })
  }, [emptyForMode, loadingMore, moreLoads, scopeKey, loadMore])
  const onLoadMore = () => {
    autoLoads.current = { key: scopeKey, count: 0 }
    setGaveUpOn(null)
    void loadMore()
  }

  if (scope.kind === 'none' && !scopeLoading) {
    return (
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">{t('menu.pedidos-sucursal')}</h1>
        <div className="state-box" role="status">
          <h2 className="text-xl font-semibold text-(--pickaroo-onyx)">{t('orders.noStoreTitle')}</h2>
          <p>{t('orders.noStoreText')}</p>
        </div>
      </div>
    )
  }

  // The table needs about 760px (more with the store column); the content area is the screen minus a 240px menu, 48px of
  // padding and, with an order open, the 400px panel. From 1280px it always fits. Between 1024px and 1280px it only does
  // with no panel and no store column; otherwise the list column falls back to the cards.
  const asTable = wide && (roomy || (!id && scope.kind !== 'all'))

  // On phones an open order replaces the list; on wide screens it sits beside it.
  const showList = wide || !id
  const detail = id ? <OrderDetail key={id} id={id} search={filters.search} asPage={!wide} onChanged={() => void list.refresh()} /> : null

  const listArea = (
    <div className="flex min-w-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">{t('menu.pedidos-sucursal')}</h1>
        <div className="flex items-center gap-3">
          {list.updatedAt !== null && <UpdatedAgo updatedAt={list.updatedAt} />}
          <button className="btn-secondary" type="button" disabled={!ready || list.refreshing} onClick={() => void list.refresh()}>
            {list.refreshing ? t('orders.refreshing') : t('orders.refresh')}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('orders.filters.status')}>
        {STATUS_FILTERS.map((status) => (
          <button
            key={status}
            type="button"
            aria-pressed={filters.status === status}
            className={`rounded-full border px-3 py-1 text-sm ${
              filters.status === status
                ? 'border-(--pickaroo-orange) bg-(--pickaroo-orange) font-medium text-(--pickaroo-onyx)'
                : 'border-(--pickaroo-border) bg-(--pickaroo-panel) hover:border-(--pickaroo-orange)'
            }`}
            onClick={() => filters.setStatus(status)}
          >
            {status === 'active' || status === 'all' ? t(`orders.filters.${status}`) : t(`orders.status.${status}`)}
          </button>
        ))}
      </div>

      <label className="flex items-center gap-2 text-sm">
        {t('orders.filters.mode')}
        <select
          className="rounded-lg border border-(--pickaroo-border) bg-(--pickaroo-panel) px-2 py-1"
          value={filters.mode}
          onChange={(event) => filters.setMode(event.target.value as ModeFilter)}
        >
          <option value="all">{t('orders.filters.modeAll')}</option>
          <option value="PICKUP">{t('orders.mode.PICKUP')}</option>
          <option value="DELIVERY">{t('orders.mode.DELIVERY')}</option>
        </select>
      </label>

      {list.error != null && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          <span>{t('orders.loadError')}: {errorMessage(list.error)}</span>
          <button className="btn-secondary" type="button" onClick={() => void list.refresh()}>{t('orders.retry')}</button>
        </div>
      )}

      {scopeLoading || list.loading ? (
        <p className="text-(--pickaroo-muted)">{t('orders.loading')}</p>
      ) : rows.length === 0 ? (
        !list.error && <p className="text-(--pickaroo-muted)">{t('orders.empty')}</p>
      ) : (
        <OrdersList rows={rows} showStore={scope.kind === 'all'} asTable={asTable} selectedId={id} search={filters.search} />
      )}

      {list.hasMore && !list.loading && (
        <div className="flex flex-col items-center gap-1">
          <button className="btn-secondary" type="button" disabled={list.loadingMore} onClick={onLoadMore}>
            {list.loadingMore ? t('orders.loadingMore') : t('orders.loadMore')}
          </button>
          {emptyForMode && gaveUpOn === scopeKey && !list.loadingMore && (
            <p className="text-sm text-(--pickaroo-muted)">{t('orders.modeHint')}</p>
          )}
        </div>
      )}
    </div>
  )

  if (!wide) return showList ? listArea : <div className="max-w-2xl">{detail}</div>
  return (
    <div className="flex items-start gap-4">
      {listArea}
      {detail && (
        <aside className="sticky top-4 max-h-[calc(100vh-2rem)] w-96 shrink-0 overflow-y-auto rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4 shadow-sm" aria-label={t('orders.detail.panel')}>
          {detail}
        </aside>
      )}
    </div>
  )
}

export default OrdersPage
