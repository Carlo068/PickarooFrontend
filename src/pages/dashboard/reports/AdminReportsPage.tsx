import { useState } from 'react'
import type { ChangeEvent, FocusEvent, FormEvent } from 'react'
import { useQuery } from '@apollo/client/react'
import { useTranslation } from 'react-i18next'
import { EmptyState } from '../../../components/EmptyState'
import { ErrorNotice } from '../../../components/ErrorNotice'
import { TableSkeleton } from '../../../components/Skeleton'
import { FieldError } from '../../../forms/FieldError'
import { validatesOnBlur } from '../../../forms/blur'
import { useCurrentStore } from '../../../dashboard/useCurrentStore'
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

  /** The two ends of the range are validated together when one is left, and the error clears when one changes. */
  const rangeProps = (end: keyof DateRange) => ({
    'aria-invalid': rangeInvalid || undefined,
    'aria-describedby': rangeInvalid ? 'report-range-error' : undefined,
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      const { value } = event.target
      setRangeInvalid(false)
      setRange((current) => ({ ...current, [end]: value }))
    },
    onBlur: (event: FocusEvent) => {
      if (validatesOnBlur(event)) setRangeInvalid(!range.from || !range.to || range.from > range.to)
    },
  })

  const activeStore = scope.kind === 'all' ? t('stores.all') : scope.kind === 'store' ? store?.name : ''

  return (
    <div className="mx-auto flex max-w-300 flex-col gap-6">
      <header>
        <p className="text-sm font-medium text-text">{t('adminReports.kicker')}</p>
        <h1 className="page-title mt-1">{t('adminReports.title')}</h1>
        <p className="mt-2 max-w-3xl text-sm text-body">{t('adminReports.description')}</p>
      </header>

      <form className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-canvas p-4" noValidate onSubmit={applyRange}>
        <div className="min-w-36 flex-1">
          <label className="mb-2 block text-sm font-medium" htmlFor="report-from">{t('adminReports.fromUtc')}</label>
          <input id="report-from" className="form-control" type="date" required value={range.from} {...rangeProps('from')} />
        </div>
        <div className="min-w-36 flex-1">
          <label className="mb-2 block text-sm font-medium" htmlFor="report-to">{t('adminReports.toUtc')}</label>
          <input id="report-to" className="form-control" type="date" required value={range.to} {...rangeProps('to')} />
        </div>
        <button className="btn-primary" type="submit">{t('adminReports.apply')}</button>
        {rangeInvalid && <div className="w-full" role="alert"><FieldError id="report-range-error">{t('adminReports.invalidRange')}</FieldError></div>}
        {activeStore && <p className="w-full text-sm text-body">{t('adminReports.storeScope', { store: activeStore })}</p>}
      </form>

      {scopeLoading && <TableSkeleton label={t('adminReports.loadingStores')} />}
      {!scopeLoading && scope.kind === 'none' && <EmptyState level="h2" title={t('adminReports.noStoreTitle')} text={t('adminReports.noStoreText')} />}

      {canQuery && (
        <>
          <section className="rounded-2xl border border-line bg-canvas p-4 sm:p-6" aria-labelledby="sales-heading">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="sales-heading" className="text-title-small font-bold">{t('adminReports.salesTitle')}</h2>
                <p className="mt-1 text-sm text-body">{t('adminReports.salesDescription')}</p>
              </div>
              {salesRows.length > 0 && <div className="sm:text-right"><span className="block text-sm text-body">{t('adminReports.totalRevenue')}</span><strong className="text-title-small tabular-nums">{formatMoney(totalRevenue, i18n.language)}</strong></div>}
            </div>

            {sales.loading && !sales.data ? <div className="mt-4"><TableSkeleton label={t('adminReports.loading')} /></div> : sales.error ? (
              <ErrorNotice className="mt-4" error={sales.error} operation="AdminSalesReport" onRetry={() => void sales.refetch()} />
            ) : salesRows.length === 0 ? (
              <div className="mt-4"><EmptyState title={t('adminReports.salesEmptyTitle')} text={t('adminReports.salesEmptyText')} /></div>
            ) : (
              <>
                <figure className="mt-6 rounded-2xl border border-line p-4" aria-labelledby="sales-chart-title">
                  <figcaption id="sales-chart-title" className="mb-4 text-sm font-medium">{t('adminReports.chartTitle')}</figcaption>
                  <ol className="grid gap-3" aria-label={t('adminReports.chartTitle')}>
                    {topRows.map((row) => (
                      <li key={`${row.storeId}-${row.type}-${row.itemId}`} className="grid gap-1 sm:grid-cols-[minmax(8rem,1fr)_minmax(8rem,2fr)_auto] sm:items-center sm:gap-3">
                        <span className="text-sm break-words">{row.name}</span>
                        <span className="h-3" aria-hidden="true">
                          <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.max(2, (row.revenue / maxRevenue) * 100)}%` }} />
                        </span>
                        <strong className="text-sm tabular-nums sm:text-right">{formatMoney(row.revenue, i18n.language)}</strong>
                      </li>
                    ))}
                  </ol>
                </figure>

                <div className="table-frame mt-6">
                  <table className="data-table min-w-176">
                    <caption className="sr-only">{t('adminReports.salesTable')}</caption>
                    <thead>
                      <tr><th scope="col">{t('adminReports.item')}</th><th scope="col">{t('adminReports.type')}</th><th scope="col">{t('adminReports.store')}</th><th className="num" scope="col">{t('adminReports.quantity')}</th><th className="num" scope="col">{t('adminReports.orders')}</th><th className="num" scope="col">{t('adminReports.revenue')}</th></tr>
                    </thead>
                    <tbody>
                      {salesRows.map((row) => (
                        <tr key={`${row.storeId}-${row.type}-${row.itemId}`}>
                          <th scope="row">{row.name}</th>
                          <td>{t(row.type === 'PACKAGE' ? 'adminReports.package' : 'adminReports.product')}</td>
                          <td>{row.storeName}</td>
                          <td className="num">{number.format(row.quantity)}</td>
                          <td className="num">{number.format(row.orderCount)}</td>
                          <td className="num font-medium">{formatMoney(row.revenue, i18n.language)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          <section className="rounded-2xl border border-line bg-canvas p-4 sm:p-6" aria-labelledby="demand-heading">
            <h2 id="demand-heading" className="text-title-small font-bold">{t('adminReports.demandTitle')}</h2>
            <p className="mt-1 text-sm text-body">{t('adminReports.demandDescription')}</p>
            {demand.loading && !demand.data ? <div className="mt-4"><TableSkeleton label={t('adminReports.loading')} /></div> : demand.error ? (
              <ErrorNotice className="mt-4" error={demand.error} operation="AdminPackageComponentDemand" onRetry={() => void demand.refetch()} />
            ) : demandRows.length === 0 ? (
              <div className="mt-4"><EmptyState title={t('adminReports.demandEmptyTitle')} text={t('adminReports.demandEmptyText')} /></div>
            ) : (
              <div className="table-frame mt-4">
                <table className="data-table min-w-152">
                  <caption className="sr-only">{t('adminReports.demandTable')}</caption>
                  <thead>
                    <tr><th scope="col">{t('adminReports.item')}</th><th scope="col">{t('adminReports.store')}</th><th className="num" scope="col">{t('adminReports.needed')}</th><th className="num" scope="col">{t('adminReports.packagesSold')}</th><th className="num" scope="col">{t('adminReports.inPackages')}</th></tr>
                  </thead>
                  <tbody>
                    {demandRows.map((row) => (
                      <tr key={`${row.storeId}-${row.productId}`}>
                        <th scope="row">{row.name}</th>
                        <td>{row.storeName}</td>
                        <td className="num">{number.format(row.quantityNeeded)}</td>
                        <td className="num">{number.format(row.packagesSold)}</td>
                        <td className="num">{number.format(row.inPackages)}</td>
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
