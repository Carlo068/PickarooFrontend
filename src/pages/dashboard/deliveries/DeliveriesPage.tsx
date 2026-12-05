import { useCallback, useMemo, useState } from 'react'
import { useQuery } from '@apollo/client/react'
import { useTranslation } from 'react-i18next'
import { useCurrentStore } from '../../../dashboard/useCurrentStore'
import { DeliveryMapOrdersQuery } from '../../../graphql/operations'
import { useDocumentTitle } from '../../../i18n/useDocumentTitle'
import DeliveryMap from './DeliveryMap'

function DeliveriesPage() {
  const { t, i18n } = useTranslation()
  const { scope, store, loading: scopeLoading } = useCurrentStore()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  useDocumentTitle('deliveryMap.title')
  const canQuery = !scopeLoading && scope.kind !== 'none'
  const query = useQuery(DeliveryMapOrdersQuery, {
    variables: { storeId: scope.kind === 'store' ? scope.id : undefined },
    skip: !canQuery,
    fetchPolicy: 'cache-and-network',
    pollInterval: 20_000,
  })
  const deliveries = useMemo(() => query.data?.orders ?? [], [query.data?.orders])
  const locatedCount = useMemo(() => deliveries.filter(order => order.driverLocation).length, [deliveries])
  const locale = i18n.language.startsWith('es') ? 'es-MX' : 'en-US'
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' })
  const mapLabels = useMemo(() => ({
    map: t('deliveryMap.mapLabel'),
    order: t('deliveryMap.order'),
    store: t('deliveryMap.store'),
    driver: t('deliveryMap.driver'),
    updated: (age: number) => age > 120 ? t('deliveryMap.stale', { seconds: age }) : t('deliveryMap.updatedSeconds', { seconds: age }),
  }), [t])
  const select = useCallback((id: string) => setSelectedId(id), [])
  const selected = deliveries.find(order => order.id === selectedId)
  const scopeName = scope.kind === 'all' ? t('stores.all') : store?.name

  return <div className="mx-auto flex max-w-7xl flex-col gap-6">
    <header><p className="text-sm font-semibold uppercase tracking-wide text-(--pickaroo-coral)">{t('deliveryMap.kicker')}</p><h1 className="mt-1 text-2xl font-bold">{t('deliveryMap.title')}</h1><p className="mt-2 max-w-3xl text-sm text-(--pickaroo-muted)">{t('deliveryMap.description')}</p></header>
    {scopeLoading && <p className="state-box" role="status">{t('deliveryMap.loadingScope')}</p>}
    {!scopeLoading && scope.kind === 'none' && <section className="state-box"><strong>{t('deliveryMap.noStoreTitle')}</strong><p>{t('deliveryMap.noStoreText')}</p></section>}
    {canQuery && <>
      <section aria-label={t('deliveryMap.summary')} className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4"><p className="text-sm text-(--pickaroo-muted)">{t('deliveryMap.activeOrders')}</p><p className="mt-1 text-2xl font-bold">{deliveries.length}</p></div>
        <div className="rounded-xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4"><p className="text-sm text-(--pickaroo-muted)">{t('deliveryMap.liveLocations')}</p><p className="mt-1 text-2xl font-bold">{locatedCount}</p></div>
        <div className="rounded-xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4"><p className="text-sm text-(--pickaroo-muted)">{t('deliveryMap.branchScope')}</p><p className="mt-1 truncate text-lg font-bold">{scopeName}</p></div>
      </section>
      {query.loading && !query.data && <p className="state-box" role="status">{t('deliveryMap.loading')}</p>}
      {query.error && !query.data && <div className="state-box" role="alert"><p>{t('deliveryMap.loadFailed')}</p><button type="button" className="font-semibold underline" onClick={() => void query.refetch()}>{t('deliveryMap.retry')}</button></div>}
      {query.data && deliveries.length === 0 && <section className="state-box"><strong>{t('deliveryMap.emptyTitle')}</strong><p>{t('deliveryMap.emptyText')}</p></section>}
      {query.data && deliveries.length > 0 && <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(18rem,1fr)]">
        <section className="rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-3 sm:p-4">
          <DeliveryMap deliveries={deliveries} selectedId={selectedId} onSelect={select} labels={mapLabels} />
          <p className="mt-2 text-xs text-(--pickaroo-muted)">{t('deliveryMap.mapAttribution')}</p>
        </section>
        <section className="rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4" aria-labelledby="delivery-list-heading">
          <h2 id="delivery-list-heading" className="text-lg font-bold">{t('deliveryMap.listTitle')}</h2>
          <ul className="mt-3 flex max-h-[34rem] flex-col gap-2 overflow-y-auto">{deliveries.map(order => <li key={order.id}>
            <button type="button" aria-pressed={selectedId === order.id} className={`w-full rounded-xl border p-3 text-left ${selectedId === order.id ? 'border-(--pickaroo-coral) bg-orange-50' : 'border-(--pickaroo-border) hover:bg-(--pickaroo-page)'}`} onClick={() => setSelectedId(order.id)}>
              <span className="flex items-center justify-between gap-2"><strong>{t('deliveryMap.order')} {order.number}</strong><span className={`h-2.5 w-2.5 rounded-full ${order.driverLocation && order.driverLocation.ageSeconds <= 120 ? 'bg-emerald-500' : 'bg-amber-500'}`} aria-hidden="true" /></span>
              <span className="mt-1 block text-sm">{order.store.name}</span>
              <span className="mt-1 block text-xs text-(--pickaroo-muted)">{order.driver?.name ?? t('deliveryMap.driverUnknown')}</span>
              {order.driverLocation ? <span className="mt-1 block text-xs text-(--pickaroo-muted)">{t(order.driverLocation.ageSeconds > 120 ? 'deliveryMap.staleAt' : 'deliveryMap.updatedAt', { date: date.format(new Date(order.driverLocation.updatedAt)) })}</span> : <span className="mt-1 block text-xs text-amber-800">{t('deliveryMap.noLocation')}</span>}
            </button>
          </li>)}</ul>
          {selected && <p className="mt-3 text-xs text-(--pickaroo-muted)" role="status">{selected.driverLocation ? t('deliveryMap.selectedLocation', { lat: selected.driverLocation.lat.toFixed(4), lng: selected.driverLocation.lng.toFixed(4) }) : t('deliveryMap.selectedWithoutLocation')}</p>}
        </section>
      </div>}
      {query.error && query.data && <p role="status" className="text-sm text-amber-800">{t('deliveryMap.staleData')}</p>}
      {query.loading && query.data && <p className="text-xs text-(--pickaroo-muted)" role="status">{t('deliveryMap.refreshing')}</p>}
    </>}
  </div>
}

export default DeliveriesPage
