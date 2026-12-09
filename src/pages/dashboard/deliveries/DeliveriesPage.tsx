import { useCallback, useMemo, useState } from 'react'
import { useQuery } from '@apollo/client/react'
import { useTranslation } from 'react-i18next'
import { EmptyState } from '../../../components/EmptyState'
import { ErrorNotice } from '../../../components/ErrorNotice'
import { RowsSkeleton, Skeleton, SkeletonBlock } from '../../../components/Skeleton'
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

  return <div className="mx-auto flex max-w-300 flex-col gap-6">
    <header><p className="text-sm font-medium text-text">{t('deliveryMap.kicker')}</p><h1 className="page-title mt-1">{t('deliveryMap.title')}</h1><p className="mt-2 max-w-3xl text-sm text-body">{t('deliveryMap.description')}</p></header>
    {scopeLoading && <RowsSkeleton label={t('deliveryMap.loadingScope')} heading={false} />}
    {!scopeLoading && scope.kind === 'none' && <EmptyState level="h2" title={t('deliveryMap.noStoreTitle')} text={t('deliveryMap.noStoreText')} />}
    {canQuery && <>
      <section aria-label={t('deliveryMap.summary')} className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-canvas p-4"><p className="text-sm text-body">{t('deliveryMap.activeOrders')}</p><p className="mt-1 text-title-card font-medium tabular-nums">{deliveries.length}</p></div>
        <div className="rounded-2xl border border-line bg-canvas p-4"><p className="text-sm text-body">{t('deliveryMap.liveLocations')}</p><p className="mt-1 text-title-card font-medium tabular-nums">{locatedCount}</p></div>
        <div className="rounded-2xl border border-line bg-canvas p-4"><p className="text-sm text-body">{t('deliveryMap.branchScope')}</p><p className="mt-1 text-lead font-medium break-words">{scopeName}</p></div>
      </section>
      {query.loading && !query.data && <Skeleton label={t('deliveryMap.loading')}><div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(18rem,1fr)]"><SkeletonBlock className="h-[22rem] sm:h-[30rem]" /><div className="grid content-start gap-2"><SkeletonBlock className="h-24" /><SkeletonBlock className="h-24" /></div></div></Skeleton>}
      {query.error && !query.data && <ErrorNotice error={query.error} operation="DeliveryMapOrders" title={t('deliveryMap.loadFailed')} onRetry={() => void query.refetch()} />}
      {query.data && deliveries.length === 0 && <EmptyState level="h2" title={t('deliveryMap.emptyTitle')} text={t('deliveryMap.emptyText')} />}
      {query.data && deliveries.length > 0 && <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(18rem,1fr)]">
        <section className="rounded-2xl border border-line bg-canvas p-3 sm:p-4">
          <DeliveryMap deliveries={deliveries} selectedId={selectedId} onSelect={select} labels={mapLabels} />
          <p className="mt-2 text-xs text-body">{t('deliveryMap.mapAttribution')}</p>
        </section>
        <section className="rounded-2xl border border-line bg-canvas p-4" aria-labelledby="delivery-list-heading">
          <h2 id="delivery-list-heading" className="text-title-small font-bold">{t('deliveryMap.listTitle')}</h2>
          <ul className="mt-3 flex flex-col gap-2">{deliveries.map(order => <li key={order.id}>
            <button type="button" aria-pressed={selectedId === order.id} className={`w-full rounded-2xl border p-3 text-left ${selectedId === order.id ? 'border-brand bg-canvas-soft' : 'border-control hover:bg-canvas-soft'}`} onClick={() => setSelectedId(order.id)}>
              <span className="block font-medium">{t('deliveryMap.order')} {order.number}</span>
              <span className="mt-1 block text-sm">{order.store.name}</span>
              <span className="mt-1 block text-sm text-body">{order.driver?.name ?? t('deliveryMap.driverUnknown')}</span>
              {order.driverLocation ? <span className="mt-1 block text-sm text-body">{t(order.driverLocation.ageSeconds > 120 ? 'deliveryMap.staleAt' : 'deliveryMap.updatedAt', { date: date.format(new Date(order.driverLocation.updatedAt)) })}</span> : <span className="mt-1 block text-sm font-medium text-text">{t('deliveryMap.noLocation')}</span>}
            </button>
          </li>)}</ul>
          {selected && <p className="mt-3 text-sm text-body" role="status">{selected.driverLocation ? t('deliveryMap.selectedLocation', { lat: selected.driverLocation.lat.toFixed(4), lng: selected.driverLocation.lng.toFixed(4) }) : t('deliveryMap.selectedWithoutLocation')}</p>}
        </section>
      </div>}
      {query.error && query.data && <p role="status" className="notice notice-warning">{t('deliveryMap.staleData')}</p>}
      {query.loading && query.data && <p className="text-xs text-body" role="status">{t('deliveryMap.refreshing')}</p>}
    </>}
  </div>
}

export default DeliveriesPage
