import { useQuery } from '@apollo/client/react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import UnsavedChangesGuard from '../../../components/UnsavedChangesGuard'
import { useCurrentStore } from '../../../dashboard/useCurrentStore'
import { useInventoryFilters } from '../../../dashboard/inventory/inventoryFilters'
import type { InventorySort } from '../../../dashboard/inventory/inventoryFilters'
import { isLowStock } from '../../../dashboard/inventory/stock'
import { useStockEditor } from '../../../dashboard/inventory/useStockEditor'
import { useStoreProducts } from '../../../dashboard/inventory/useStoreProducts'
import { useMediaQuery } from '../../../dashboard/orders/useMediaQuery'
import { errorMessage } from '../../../graphql/errors'
import { InventoryStoreQuery } from '../../../graphql/operations'
import { useDocumentTitle } from '../../../i18n/useDocumentTitle'
import InventoryList from './InventoryList'
import PackagesPanel from './PackagesPanel'

/** How long typing in the search box waits before it filters. */
export const SEARCH_DEBOUNCE_MS = 300

function Title() {
  const { t } = useTranslation()
  return <h1 className="text-2xl font-semibold">{t('menu.inventario')}</h1>
}

/** The inventory of one store: filters, the product list with inline stock editing, and the read-only packages. */
function InventoryScreen({ storeId }: { storeId: string }) {
  const { t, i18n } = useTranslation()
  const filters = useInventoryFilters()
  // The table needs about 900px and the content area is the screen minus a 240px menu and 48px of padding.
  const asTable = useMediaQuery('(min-width: 1280px)')

  const [searchText, setSearchText] = useState(filters.search)
  const { search, setSearch } = filters
  useEffect(() => {
    const next = searchText.trim()
    if (next === search) return
    const timer = setTimeout(() => setSearch(next), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [searchText, search, setSearch])

  const catalog = useQuery(InventoryStoreQuery, { variables: { storeId }, fetchPolicy: 'network-only' })
  const products = useStoreProducts({ storeId, categoryId: filters.category, search, enabled: true })
  const { patchStock } = products
  const { refetch } = catalog
  const onSaved = useCallback(
    (id: string, stock: number) => {
      patchStock(id, stock)
      // A package's stock comes from its products, so it changes with them.
      void refetch()
    },
    [patchStock, refetch],
  )
  const editor = useStockEditor(onSaved)

  const rows = useMemo(() => {
    const collator = new Intl.Collator(i18n.language)
    const shown = filters.lowOnly ? products.rows.filter((row) => isLowStock(row.stock)) : [...products.rows]
    return shown.sort((a, b) =>
      filters.sort === 'stock' ? a.stock - b.stock || collator.compare(a.name, b.name) : collator.compare(a.name, b.name),
    )
  }, [products.rows, filters.lowOnly, filters.sort, i18n.language])

  // Edits not saved yet: a draft that differs from the row's stock (or whose row is no longer loaded), and how many of
  // them sit on rows the current filters do not list. Nothing is hidden until the list has settled: while a new filter is
  // loading no row is listed yet, and every draft would look hidden for a moment.
  const loading = products.loading
  const { unsaved, hidden } = useMemo(() => {
    const byId = new Map(products.rows.map((row) => [row.id, row]))
    const listed = new Set(rows.map((row) => row.id))
    const open = Object.entries(editor.drafts).filter(([id, text]) => text !== String(byId.get(id)?.stock))
    return { unsaved: open.length, hidden: loading ? 0 : open.filter(([id]) => !listed.has(id)).length }
  }, [editor.drafts, products.rows, rows, loading])

  // Clears the filters that can hide a row, so the edits on hidden rows can be seen and saved or discarded.
  const { clear: clearFilters } = filters
  const showHidden = () => {
    setSearchText('')
    clearFilters()
  }

  const refreshing = products.refreshing || catalog.networkStatus === 4
  const refresh = () => {
    void products.refresh()
    void catalog.refetch()
  }
  const loadError = products.error ?? catalog.error
  const categories = catalog.data?.store?.categories ?? []
  const packages = catalog.data?.store?.packages

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Title />
        <button className="btn-secondary" type="button" disabled={products.loading || refreshing} onClick={refresh}>
          {refreshing ? t('inventory.refreshing') : t('inventory.refresh')}
        </button>
      </div>

      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          {t('inventory.filters.search')}
          <input
            className="rounded-lg border border-(--pickaroo-border) bg-(--pickaroo-panel) px-2 py-1"
            type="search"
            value={searchText}
            placeholder={t('inventory.filters.searchPlaceholder')}
            onChange={(event) => setSearchText(event.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1">
          {t('inventory.filters.category')}
          <select
            className="rounded-lg border border-(--pickaroo-border) bg-(--pickaroo-panel) px-2 py-1"
            value={filters.category}
            onChange={(event) => filters.setCategory(event.target.value)}
          >
            <option value="">{t('inventory.filters.categoryAll')}</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          {t('inventory.filters.sort')}
          <select
            className="rounded-lg border border-(--pickaroo-border) bg-(--pickaroo-panel) px-2 py-1"
            value={filters.sort}
            onChange={(event) => filters.setSort(event.target.value as InventorySort)}
          >
            <option value="name">{t('inventory.filters.sortName')}</option>
            <option value="stock">{t('inventory.filters.sortStock')}</option>
          </select>
        </label>
        <label className="flex items-center gap-2 pb-1">
          <input type="checkbox" checked={filters.lowOnly} onChange={(event) => filters.setLowOnly(event.target.checked)} />
          {t('inventory.filters.lowOnly')}
        </label>
      </div>

      {/* Always in the page, with the height of a one-line banner: the banner appearing while the user goes for "Save" must not
          move the rows, and a live region that already exists is announced reliably when its text appears. */}
      <div role="status" className="min-h-9">
        {unsaved > 0 && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <span>{t('inventory.unsaved', { count: unsaved })}</span>
            {hidden > 0 && (
              <>
                <span>{t('inventory.unsavedHidden', { count: hidden })}</span>
                <button className="font-medium underline" type="button" onClick={showHidden}>{t('inventory.showHidden')}</button>
              </>
            )}
          </div>
        )}
      </div>

      {loadError != null && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          <span>{t('inventory.loadError')}: {errorMessage(loadError)}</span>
          <button className="btn-secondary" type="button" onClick={refresh}>{t('inventory.retry')}</button>
        </div>
      )}

      {products.loading ? (
        <p className="text-(--pickaroo-muted)">{t('inventory.loading')}</p>
      ) : rows.length === 0 ? (
        !products.error && <p className="text-(--pickaroo-muted)">{t('inventory.empty')}</p>
      ) : (
        <InventoryList rows={rows} editor={editor} asTable={asTable} />
      )}

      {products.hasMore && !products.loading && (
        <div className="flex flex-col items-center gap-1">
          <button className="btn-secondary" type="button" disabled={products.loadingMore || refreshing} onClick={() => void products.loadMore()}>
            {products.loadingMore ? t('inventory.loadingMore') : t('inventory.loadMore')}
          </button>
          {(filters.lowOnly || filters.sort === 'stock') && (
            <p className="text-sm text-(--pickaroo-muted)">{t('inventory.partialHint')}</p>
          )}
        </div>
      )}

      {packages && <PackagesPanel packages={packages} />}

      <UnsavedChangesGuard when={unsaved > 0} />
    </div>
  )
}

/** `/app/sucursal/inventario`: the stock of one store's products, editable in place. */
function InventoryPage() {
  const { t } = useTranslation()
  const { scope, loading } = useCurrentStore()
  useDocumentTitle('meta.dashboardTitle')

  if (loading) {
    return (
      <div className="flex flex-col gap-2">
        <Title />
        <p className="text-(--pickaroo-muted)">{t('inventory.loading')}</p>
      </div>
    )
  }
  if (scope.kind === 'none' || scope.kind === 'all') {
    const none = scope.kind === 'none'
    return (
      <div className="flex flex-col gap-2">
        <Title />
        <div className="state-box" role="status">
          <h2 className="text-xl font-semibold text-(--pickaroo-onyx)">{t(none ? 'inventory.noStoreTitle' : 'inventory.pickStoreTitle')}</h2>
          <p>{t(none ? 'inventory.noStoreText' : 'inventory.pickStoreText')}</p>
        </div>
      </div>
    )
  }
  // Keyed by store: unsaved edits and filters' results never carry over to another store.
  return <InventoryScreen key={scope.id} storeId={scope.id} />
}

export default InventoryPage
