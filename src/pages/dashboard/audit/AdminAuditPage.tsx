import { useState } from 'react'
import { useQuery } from '@apollo/client/react'
import { useTranslation } from 'react-i18next'
import { EmptyState } from '../../../components/EmptyState'
import { ErrorNotice } from '../../../components/ErrorNotice'
import { RowsSkeleton } from '../../../components/Skeleton'
import { useDocumentTitle } from '../../../i18n/useDocumentTitle'
import { AdminAuditByActorQuery, AdminAuditByTargetQuery, AdminAuditEventsQuery, AdminAuditSummaryQuery } from '../../../graphql/operations'

const CATEGORIES = ['SECURITY', 'ADMIN', 'CATALOG', 'ORDER'] as const
type Category = typeof CATEGORIES[number]
type Selection = { actorId?: string; targetType?: string; targetId?: string }

function utcToday() {
  return new Date().toISOString().slice(0, 10)
}

function AdminAuditPage() {
  const { t, i18n } = useTranslation()
  const [day, setDay] = useState(utcToday)
  const [category, setCategory] = useState<Category>('ADMIN')
  const [selection, setSelection] = useState<Selection | null>(null)
  useDocumentTitle('adminAudit.title')

  const summary = useQuery(AdminAuditSummaryQuery, { variables: { day }, fetchPolicy: 'cache-and-network' })
  const events = useQuery(AdminAuditEventsQuery, { variables: { category, day, limit: 50 }, fetchPolicy: 'cache-and-network' })
  const actorHistory = useQuery(AdminAuditByActorQuery, {
    variables: { actorId: selection?.actorId ?? '', limit: 50 }, skip: !selection?.actorId, fetchPolicy: 'cache-and-network',
  })
  const targetHistory = useQuery(AdminAuditByTargetQuery, {
    variables: { targetType: selection?.targetType ?? '', targetId: selection?.targetId ?? '', limit: 50 },
    skip: !selection?.targetType || !selection.targetId, fetchPolicy: 'cache-and-network',
  })
  const countRows = summary.data?.auditSummary ?? []
  const eventRows = events.data?.auditEvents ?? []
  const historyRows = selection?.actorId ? actorHistory.data?.auditByActor : targetHistory.data?.auditByTarget
  const historyLoading = selection?.actorId ? actorHistory.loading : targetHistory.loading
  const historyError = selection?.actorId ? actorHistory.error : targetHistory.error
  const locale = i18n.language.startsWith('es') ? 'es-MX' : 'en-US'
  const formatter = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })

  function label(value: string) {
    return t(`adminAudit.values.${value}`, { defaultValue: value.replaceAll('_', ' ').toLowerCase() })
  }

  function renderEvents(rows: typeof eventRows) {
    if (!rows.length) return <div className="mt-4"><EmptyState title={t('adminAudit.emptyTitle')} text={t('adminAudit.emptyText')} /></div>
    return <ul className="mt-4 divide-y divide-line rounded-2xl border border-line">
      {rows.map(event => <li key={event.id} className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div><p className="font-medium">{label(event.type)}</p><p className="mt-1 text-sm text-body">{formatter.format(new Date(event.occurredAt))} · {label(event.category)}{event.actorRole ? ` · ${label(event.actorRole)}` : ''}</p></div>
          <span className={`badge ${event.success ? 'badge-positive' : 'badge-warning'}`}>{event.success ? t('adminAudit.success') : t('adminAudit.failed')}</span>
        </div>
        {event.reason && <p className="mt-2 text-sm text-body">{event.reason}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {event.actorId && event.actorId !== 'ANONYMOUS' && <button className="btn-secondary max-w-full break-all" type="button" onClick={() => setSelection({ actorId: event.actorId })}>{t('adminAudit.byActor', { id: event.actorId })}</button>}
          {event.targetType && event.targetId && <button className="btn-secondary max-w-full break-all" type="button" onClick={() => setSelection({ targetType: event.targetType!, targetId: event.targetId! })}>{t('adminAudit.byTarget', { type: label(event.targetType), id: event.targetId })}</button>}
        </div>
      </li>)}
    </ul>
  }

  return <div className="mx-auto flex max-w-300 flex-col gap-6">
    <header><p className="text-sm font-medium text-text">{t('adminAudit.kicker')}</p><h1 className="page-title mt-1">{t('adminAudit.title')}</h1><p className="mt-2 max-w-3xl text-sm text-body">{t('adminAudit.description')}</p></header>

    <section className="rounded-2xl border border-line bg-canvas p-4 sm:p-6" aria-labelledby="audit-summary-title">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="audit-summary-title" className="text-title-small font-bold">{t('adminAudit.summary')}</h2><p className="text-sm text-body">{t('adminAudit.utcDay')}</p></div><label className="grid gap-2 text-sm font-medium">{t('adminAudit.day')}<input className="form-control" type="date" value={day} onChange={e => { setDay(e.target.value); setSelection(null) }} /></label></div>
      {summary.loading && !summary.data && <RowsSkeleton className="mt-4" label={t('adminAudit.loading')} heading={false} />}
      {summary.error && !summary.data && <ErrorNotice className="mt-4" error={summary.error} operation="AdminAuditSummary" title={t('adminAudit.loadFailed')} onRetry={() => void summary.refetch()} />}
      {summary.data && countRows.length === 0 && <div className="mt-4"><EmptyState title={t('adminAudit.noSummaryTitle')} text={t('adminAudit.noSummaryText')} /></div>}
      {countRows.length > 0 && <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{countRows.map((row, index) => <li key={`${row.category}-${row.type}-${index}`} className="rounded-2xl border border-line p-4"><p className="text-sm text-body">{label(row.category)} · {label(row.type)}</p><p className="mt-2 text-title-card font-medium tabular-nums">{row.total}</p><p className="text-sm text-body">{t('adminAudit.failures', { count: row.failures })}</p></li>)}</ul>}
      {summary.error && summary.data && <p role="status" className="notice notice-warning mt-3">{t('adminAudit.staleData')}</p>}
    </section>

    <section className="rounded-2xl border border-line bg-canvas p-4 sm:p-6" aria-labelledby="audit-events-title">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="audit-events-title" className="text-title-small font-bold">{t('adminAudit.events')}</h2><p className="text-sm text-body">{t('adminAudit.eventsDescription')}</p></div><label className="grid gap-2 text-sm font-medium">{t('adminAudit.category')}<select className="form-control" value={category} onChange={e => setCategory(e.target.value as Category)}>{CATEGORIES.map(value => <option key={value} value={value}>{label(value)}</option>)}</select></label></div>
      {events.loading && !events.data && <RowsSkeleton className="mt-4" label={t('adminAudit.loading')} heading={false} />}
      {events.error && !events.data && <ErrorNotice className="mt-4" error={events.error} operation="AdminAuditEvents" title={t('adminAudit.loadFailed')} onRetry={() => void events.refetch()} />}
      {events.data && renderEvents(eventRows)}
      {events.error && events.data && <p role="status" className="notice notice-warning mt-3">{t('adminAudit.staleData')}</p>}
    </section>

    {selection && <section className="rounded-2xl border border-line bg-canvas p-4 sm:p-6" aria-labelledby="audit-history-title">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="audit-history-title" className="text-title-small font-bold">{t('adminAudit.history')}</h2><p className="text-sm text-body">{selection.actorId ? t('adminAudit.actorHistory', { id: selection.actorId }) : t('adminAudit.targetHistory', { type: label(selection.targetType!), id: selection.targetId })}</p></div><button className="btn-secondary" type="button" onClick={() => setSelection(null)}>{t('adminAudit.close')}</button></div>
      {historyLoading && !historyRows && <RowsSkeleton className="mt-4" label={t('adminAudit.loading')} heading={false} />}
      {historyError && !historyRows && <ErrorNotice className="mt-4" error={historyError} operation={selection.actorId ? 'AdminAuditByActor' : 'AdminAuditByTarget'} title={t('adminAudit.loadFailed')} onRetry={() => void (selection.actorId ? actorHistory.refetch() : targetHistory.refetch())} />}
      {historyRows && renderEvents(historyRows)}
    </section>}
  </div>
}

export default AdminAuditPage
