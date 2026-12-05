import { useState } from 'react'
import { useQuery } from '@apollo/client/react'
import { useTranslation } from 'react-i18next'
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
    if (!rows.length) return <div className="state-box"><strong>{t('adminAudit.emptyTitle')}</strong><p>{t('adminAudit.emptyText')}</p></div>
    return <ul className="divide-y divide-(--pickaroo-border)">
      {rows.map(event => <li key={event.id} className="py-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div><p className="font-semibold">{label(event.type)}</p><p className="mt-1 text-sm text-(--pickaroo-muted)">{formatter.format(new Date(event.occurredAt))} · {label(event.category)}{event.actorRole ? ` · ${label(event.actorRole)}` : ''}</p></div>
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${event.success ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>{event.success ? t('adminAudit.success') : t('adminAudit.failed')}</span>
        </div>
        {event.reason && <p className="mt-2 text-sm text-(--pickaroo-muted)">{event.reason}</p>}
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          {event.actorId && event.actorId !== 'ANONYMOUS' && <button className="rounded-lg border border-(--pickaroo-border) px-3 py-1.5 underline" type="button" onClick={() => setSelection({ actorId: event.actorId })}>{t('adminAudit.byActor', { id: event.actorId })}</button>}
          {event.targetType && event.targetId && <button className="rounded-lg border border-(--pickaroo-border) px-3 py-1.5 underline" type="button" onClick={() => setSelection({ targetType: event.targetType!, targetId: event.targetId! })}>{t('adminAudit.byTarget', { type: label(event.targetType), id: event.targetId })}</button>}
        </div>
      </li>)}
    </ul>
  }

  return <main className="mx-auto flex max-w-7xl flex-col gap-6">
    <header><p className="text-sm font-semibold uppercase tracking-wide text-(--pickaroo-coral)">{t('adminAudit.kicker')}</p><h1 className="mt-1 text-2xl font-bold">{t('adminAudit.title')}</h1><p className="mt-2 max-w-3xl text-sm text-(--pickaroo-muted)">{t('adminAudit.description')}</p></header>

    <section className="rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4 sm:p-6" aria-labelledby="audit-summary-title">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="audit-summary-title" className="text-lg font-bold">{t('adminAudit.summary')}</h2><p className="text-sm text-(--pickaroo-muted)">{t('adminAudit.utcDay')}</p></div><label className="text-sm font-semibold">{t('adminAudit.day')}<input className="form-control mt-1" type="date" value={day} onChange={e => { setDay(e.target.value); setSelection(null) }} /></label></div>
      {summary.loading && !summary.data && <p className="py-6 text-center text-sm" role="status">{t('adminAudit.loading')}</p>}
      {summary.error && !summary.data && <div className="state-box mt-4" role="alert"><p>{t('adminAudit.loadFailed')}</p><button className="font-semibold underline" type="button" onClick={() => void summary.refetch()}>{t('adminAudit.retry')}</button></div>}
      {summary.data && countRows.length === 0 && <div className="state-box mt-4"><strong>{t('adminAudit.noSummaryTitle')}</strong><p>{t('adminAudit.noSummaryText')}</p></div>}
      {countRows.length > 0 && <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{countRows.map((row, index) => <li key={`${row.category}-${row.type}-${index}`} className="rounded-xl border border-(--pickaroo-border) p-4"><p className="text-sm text-(--pickaroo-muted)">{label(row.category)} · {label(row.type)}</p><p className="mt-2 text-2xl font-bold">{row.total}</p><p className="text-sm text-(--pickaroo-muted)">{t('adminAudit.failures', { count: row.failures })}</p></li>)}</ul>}
      {summary.error && summary.data && <p role="status" className="mt-3 text-sm text-amber-800">{t('adminAudit.staleData')}</p>}
    </section>

    <section className="rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4 sm:p-6" aria-labelledby="audit-events-title">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="audit-events-title" className="text-lg font-bold">{t('adminAudit.events')}</h2><p className="text-sm text-(--pickaroo-muted)">{t('adminAudit.eventsDescription')}</p></div><label className="text-sm font-semibold">{t('adminAudit.category')}<select className="form-control mt-1" value={category} onChange={e => setCategory(e.target.value as Category)}>{CATEGORIES.map(value => <option key={value} value={value}>{label(value)}</option>)}</select></label></div>
      {events.loading && !events.data && <p className="py-6 text-center text-sm" role="status">{t('adminAudit.loading')}</p>}
      {events.error && !events.data && <div className="state-box mt-4" role="alert"><p>{t('adminAudit.loadFailed')}</p><button className="font-semibold underline" type="button" onClick={() => void events.refetch()}>{t('adminAudit.retry')}</button></div>}
      {events.data && renderEvents(eventRows)}
      {events.error && events.data && <p role="status" className="mt-3 text-sm text-amber-800">{t('adminAudit.staleData')}</p>}
    </section>

    {selection && <section className="rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4 sm:p-6" aria-labelledby="audit-history-title">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="audit-history-title" className="text-lg font-bold">{t('adminAudit.history')}</h2><p className="text-sm text-(--pickaroo-muted)">{selection.actorId ? t('adminAudit.actorHistory', { id: selection.actorId }) : t('adminAudit.targetHistory', { type: label(selection.targetType!), id: selection.targetId })}</p></div><button className="rounded-lg border border-(--pickaroo-border) px-3 py-2 font-semibold" type="button" onClick={() => setSelection(null)}>{t('adminAudit.close')}</button></div>
      {historyLoading && !historyRows && <p className="py-5 text-sm" role="status">{t('adminAudit.loading')}</p>}
      {historyError && !historyRows && <div className="state-box mt-4" role="alert"><p>{t('adminAudit.loadFailed')}</p><button className="font-semibold underline" type="button" onClick={() => void (selection.actorId ? actorHistory.refetch() : targetHistory.refetch())}>{t('adminAudit.retry')}</button></div>}
      {historyRows && renderEvents(historyRows)}
    </section>}
  </main>
}

export default AdminAuditPage
