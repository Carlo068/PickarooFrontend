import { useState } from 'react'
import type { FormEvent } from 'react'
import { useQuery } from '@apollo/client/react'
import { useTranslation } from 'react-i18next'
import { useCurrentStore } from '../../../dashboard/useCurrentStore'
import { errorMessage } from '../../../graphql/errors'
import { AdminPackageComponentDemandQuery, AdminSalesReportQuery } from '../../../graphql/operations'
import { formatMoney, localeOf } from '../../../format'
import { useDocumentTitle } from '../../../i18n/useDocumentTitle'

interface DateRange {
  from: string
  to: string
}

function dateInputValue(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function initialRange(): DateRange {
  const now = new Date()
  const from = new Date(now)
  from.setUTCDate(from.getUTCDate() - 29)
  return { from: dateInputValue(from), to: dateInputValue(now) }
}

function reportDate(value: string, endOfDay: boolean): string {
  return `${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z`
}

/** Real, permission-checked API reports for the selected store scope and UTC date range. */
function AdminReportsPage() {
  const { t, i18n } = useTranslation()
  const { scope, loading: scopeLoading, store } = useCurrentStore()
  const [range, setRange] = useState<DateRange>(initialRange)
  const [appliedRange, setAppliedRange] = useState<DateRange>(initialRange)
  const [rangeInvalid, setRangeInvalid] = useState(false)
  useDocumentTitle('meta.dashboardTitle')

  const canQuery = !scopeLoading && scope.kind !== 'none'
  const variables = {
    from: reportDate(appliedRange.from, false),
    to: reportDate(appliedRange.to, true),
    storeId: scope.kind === 'store' ? scope.id : undefined,
  }
  const sales = useQuery(AdminSalesReportQuery, { variables, skip: !canQuery })
  const demand = useQuery(AdminPackageComponentDemandQuery, { variables, skip: !canQuery })
  const salesRows = sales.data?.salesReport ?? []
  const demandRows = demand.data?.packageComponentDemand ?? []
  const topRows = [...salesRows].sort((a, b) => b.revenue - a.revenue).slice(0, 8)
  const maxRevenue = Math.max(1, ...topRows.map((row) => row.revenue))
  const totalRevenue = salesRows.reduce((sum, row) => sum + row.revenue, 0)
  const number = new Intl.NumberFormat(localeOf(i18n.language))

  function applyRange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!range.from || !range.to || range.from > range.to) {
      setRangeInvalid(true)
      return
    }
    setRangeInvalid(false)
    setAppliedRange(range)
  }

  const activeStore = scope.kind === 'all' ? t('stores.all') : scope.kind === 'store' ? store?.name : ''

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-(--pickaroo-coral)">{t('adminReports.kicker')}</p>
        <h1 className="mt-1 text-2xl font-bold">{t('adminReports.title')}</h1>
        <p className="mt-2 max-w-3xl text-sm text-(--pickaroo-muted)">{t('adminReports.description')}</p>
      </header>

      <form className="flex flex-wrap items-end gap-3 rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4" onSubmit={applyRange}>
        <div className="min-w-36 flex-1">
          <label className="mb-1 block text-sm font-semibold" htmlFor="report-from">{t('adminReports.fromUtc')}</label>
          <input id="report-from" className="form-control" type="date" required value={range.from} onChange={(event) => setRange((current) => ({ ...current, from: event.target.value }))} />
        </div>
        <div className="min-w-36 flex-1">
          <label className="mb-1 block text-sm font-semibold" htmlFor="report-to">{t('adminReports.toUtc')}</label>
          <input id="report-to" className="form-control" type="date" required value={range.to} onChange={(event) => setRange((current) => ({ ...current, to: event.target.value }))} />
        </div>
        <button className="btn-brand" type="submit">{t('adminReports.apply')}</button>
        {rangeInvalid && <p className="w-full text-sm text-red-700" role="alert">{t('adminReports.invalidRange')}</p>}
        {activeStore && <p className="w-full text-sm text-(--pickaroo-muted)">{t('adminReports.storeScope', { store: activeStore })}</p>}
      </form>

      {scopeLoading && <p className="rounded-xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-5 text-sm" role="status">{t('adminReports.loadingStores')}</p>}
      {!scopeLoading && scope.kind === 'none' && (
        <section className="rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-8 text-center">
          <h2 className="text-lg font-semibold">{t('adminReports.noStoreTitle')}</h2>
          <p className="mt-2 text-sm text-(--pickaroo-muted)">{t('adminReports.noStoreText')}</p>
        </section>
      )}

      {canQuery && (
        <>
          <section className="rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4 sm:p-6" aria-labelledby="sales-heading">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="sales-heading" className="text-lg font-bold">{t('adminReports.salesTitle')}</h2>
                <p className="mt-1 text-sm text-(--pickaroo-muted)">{t('adminReports.salesDescription')}</p>
              </div>
              {salesRows.length > 0 && <div className="rounded-xl bg-(--pickaroo-page) px-4 py-2"><span className="block text-xs text-(--pickaroo-muted)">{t('adminReports.totalRevenue')}</span><strong className="text-lg">{formatMoney(totalRevenue, i18n.language)}</strong></div>}
            </div>

            {sales.loading && !sales.data ? <p className="py-8 text-sm text-(--pickaroo-muted)" role="status">{t('adminReports.loading')}</p> : sales.error ? (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900" role="alert">
                <p>{errorMessage(sales.error)}</p>
                <button className="mt-2 font-semibold underline" type="button" onClick={() => void sales.refetch()}>{t('adminReports.retry')}</button>
              </div>
            ) : salesRows.length === 0 ? (
              <div className="mt-4 rounded-xl bg-(--pickaroo-page) p-6 text-center">
                <h3 className="font-semibold">{t('adminReports.salesEmptyTitle')}</h3>
                <p className="mt-1 text-sm text-(--pickaroo-muted)">{t('adminReports.salesEmptyText')}</p>
              </div>
            ) : (
              <>
                <figure className="mt-6 rounded-xl bg-(--pickaroo-page) p-4" aria-labelledby="sales-chart-title">
                  <figcaption id="sales-chart-title" className="mb-4 text-sm font-semibold">{t('adminReports.chartTitle')}</figcaption>
                  <ol className="grid gap-3" aria-label={t('adminReports.chartTitle')}>
                    {topRows.map((row) => (
                      <li key={`${row.storeId}-${row.type}-${row.itemId}`} className="grid gap-1 sm:grid-cols-[minmax(8rem,1fr)_minmax(8rem,2fr)_auto] sm:items-center sm:gap-3">
                        <span className="truncate text-sm" title={row.name}>{row.name}</span>
                        <span className="h-3 overflow-hidden rounded-full bg-(--pickaroo-border)" aria-hidden="true">
                          <span className="block h-full rounded-full bg-(--pickaroo-coral)" style={{ width: `${Math.max(2, (row.revenue / maxRevenue) * 100)}%` }} />
                        </span>
                        <strong className="text-sm tabular-nums sm:text-right">{formatMoney(row.revenue, i18n.language)}</strong>
                      </li>
                    ))}
                  </ol>
                </figure>

                <div className="mt-6 overflow-x-auto rounded-xl border border-(--pickaroo-border)">
                  <table className="w-full min-w-[44rem] text-left text-sm">
                    <caption className="sr-only">{t('adminReports.salesTable')}</caption>
                    <thead className="bg-(--pickaroo-page) text-xs uppercase text-(--pickaroo-muted)">
                      <tr><th className="px-3 py-2">{t('adminReports.item')}</th><th className="px-3 py-2">{t('adminReports.type')}</th><th className="px-3 py-2">{t('adminReports.store')}</th><th className="px-3 py-2 text-right">{t('adminReports.quantity')}</th><th className="px-3 py-2 text-right">{t('adminReports.orders')}</th><th className="px-3 py-2 text-right">{t('adminReports.revenue')}</th></tr>
                    </thead>
                    <tbody className="divide-y divide-(--pickaroo-border)">
                      {salesRows.map((row) => (
                        <tr key={`${row.storeId}-${row.type}-${row.itemId}`}>
                          <th scope="row" className="px-3 py-2 font-semibold">{row.name}</th>
                          <td className="px-3 py-2">{t(row.type === 'PACKAGE' ? 'adminReports.package' : 'adminReports.product')}</td>
                          <td className="px-3 py-2">{row.storeName}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{number.format(row.quantity)}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{number.format(row.orderCount)}</td>
                          <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatMoney(row.revenue, i18n.language)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          <section className="rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4 sm:p-6" aria-labelledby="demand-heading">
            <h2 id="demand-heading" className="text-lg font-bold">{t('adminReports.demandTitle')}</h2>
            <p className="mt-1 text-sm text-(--pickaroo-muted)">{t('adminReports.demandDescription')}</p>
            {demand.loading && !demand.data ? <p className="py-8 text-sm text-(--pickaroo-muted)" role="status">{t('adminReports.loading')}</p> : demand.error ? (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900" role="alert">
                <p>{errorMessage(demand.error)}</p>
                <button className="mt-2 font-semibold underline" type="button" onClick={() => void demand.refetch()}>{t('adminReports.retry')}</button>
              </div>
            ) : demandRows.length === 0 ? (
              <div className="mt-4 rounded-xl bg-(--pickaroo-page) p-6 text-center">
                <h3 className="font-semibold">{t('adminReports.demandEmptyTitle')}</h3>
                <p className="mt-1 text-sm text-(--pickaroo-muted)">{t('adminReports.demandEmptyText')}</p>
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-xl border border-(--pickaroo-border)">
                <table className="w-full min-w-[38rem] text-left text-sm">
                  <caption className="sr-only">{t('adminReports.demandTable')}</caption>
                  <thead className="bg-(--pickaroo-page) text-xs uppercase text-(--pickaroo-muted)">
                    <tr><th className="px-3 py-2">{t('adminReports.item')}</th><th className="px-3 py-2">{t('adminReports.store')}</th><th className="px-3 py-2 text-right">{t('adminReports.needed')}</th><th className="px-3 py-2 text-right">{t('adminReports.packagesSold')}</th><th className="px-3 py-2 text-right">{t('adminReports.inPackages')}</th></tr>
                  </thead>
                  <tbody className="divide-y divide-(--pickaroo-border)">
                    {demandRows.map((row) => (
                      <tr key={`${row.storeId}-${row.productId}`}>
                        <th scope="row" className="px-3 py-2 font-semibold">{row.name}</th>
                        <td className="px-3 py-2">{row.storeName}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{number.format(row.quantityNeeded)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{number.format(row.packagesSold)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{number.format(row.inPackages)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

export default AdminReportsPage
