import { useQuery } from '@apollo/client/react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { applicationName, formatDateTime } from '../../../applicationReview/helpers'
import { StoreApplicationsQuery } from '../../../applicationReview/operations'
import type { StoreApplicationStatus } from '../../../gql/graphql'
import { errorMessage } from '../../../graphql/errors'
import StatusBadge from './StatusBadge'

const PAGE_SIZE = 20
const STATUS_FILTERS: StoreApplicationStatus[] = ['SUBMITTED', 'IN_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'REJECTED']

/** The review queue: oldest submitted first (the API's order), filtered by status and by a search text. */
function ApplicationList() {
  const { t, i18n } = useTranslation()
  const [status, setStatus] = useState<StoreApplicationStatus | ''>('')
  const [searchDraft, setSearchDraft] = useState('')
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)

  const applications = useQuery(StoreApplicationsQuery, {
    variables: { status: status || null, search: search || null, limit: PAGE_SIZE, offset },
    fetchPolicy: 'no-cache',
    notifyOnNetworkStatusChange: true,
  })
  const page = applications.data?.storeApplications

  function submitSearch(event: FormEvent) {
    event.preventDefault()
    setOffset(0)
    setSearch(searchDraft.trim())
  }

  return (
    <div className="flex flex-col gap-5">
      <form className="flex flex-wrap items-end gap-3" role="search" onSubmit={submitSearch}>
        <div>
          <label htmlFor="application-status" className="mb-1 block text-sm font-semibold">{t('applicationReview.list.status')}</label>
          <select
            id="application-status"
            className="rounded-lg border border-(--pickaroo-border) bg-white px-3 py-2"
            value={status}
            onChange={event => { setStatus(event.target.value as StoreApplicationStatus | ''); setOffset(0) }}
          >
            <option value="">{t('applicationReview.list.allStatuses')}</option>
            {STATUS_FILTERS.map(value => <option key={value} value={value}>{t(`storeApplication.statuses.${value}`)}</option>)}
          </select>
        </div>
        <div className="min-w-60 flex-1">
          <label htmlFor="application-search" className="mb-1 block text-sm font-semibold">{t('applicationReview.list.search')}</label>
          <input
            id="application-search"
            className="w-full rounded-lg border border-(--pickaroo-border) bg-white px-3 py-2"
            type="search"
            maxLength={100}
            placeholder={t('applicationReview.list.searchPlaceholder')}
            value={searchDraft}
            onChange={event => setSearchDraft(event.target.value)}
          />
        </div>
        <button className="rounded-lg bg-(--pickaroo-coral) px-4 py-2 font-semibold text-white" type="submit">{t('applicationReview.list.searchButton')}</button>
      </form>

      {applications.loading && !page && <p role="status" className="py-8 text-center text-(--pickaroo-muted)">{t('applicationReview.list.loading')}</p>}
      {applications.error && !page && (
        <div className="state-box" role="alert">
          <p>{errorMessage(applications.error)}</p>
          <button className="font-semibold underline" type="button" onClick={() => void applications.refetch()}>{t('applicationReview.retry')}</button>
        </div>
      )}
      {page && page.items.length === 0 && <div className="state-box"><strong>{t('applicationReview.list.emptyTitle')}</strong><p>{t('applicationReview.list.emptyText')}</p></div>}
      {page && page.items.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-(--pickaroo-border) bg-(--pickaroo-panel)">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-(--pickaroo-border) bg-(--pickaroo-page)">
                <th className="p-3">{t('applicationReview.list.business')}</th>
                <th className="p-3">{t('applicationReview.list.rfc')}</th>
                <th className="p-3">{t('applicationReview.list.applicant')}</th>
                <th className="p-3">{t('applicationReview.list.state')}</th>
                <th className="p-3">{t('applicationReview.list.submitted')}</th>
                <th className="p-3">{t('applicationReview.list.reviewer')}</th>
              </tr>
            </thead>
            <tbody>
              {page.items.map(item => (
                <tr key={item.id} className="border-b border-(--pickaroo-border) last:border-0">
                  <td className="p-3">
                    <Link className="font-semibold underline decoration-transparent underline-offset-4 hover:decoration-current" to={`/app/admin/solicitudes/${item.id}`}>{applicationName(item)}</Link>
                    <span className="block text-xs text-(--pickaroo-muted)">{t('applicationReview.list.counts', { branches: item.branchCount, employees: item.employeeCount })}</span>
                  </td>
                  <td className="p-3">{item.rfc ?? '—'}</td>
                  <td className="p-3">{item.applicantEmail}</td>
                  <td className="p-3"><StatusBadge status={item.status} /></td>
                  <td className="p-3">{formatDateTime(item.submittedAt, i18n.language) || '—'}</td>
                  <td className="p-3">{item.reviewer?.name ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {applications.error && page && <p className="text-sm text-amber-800" role="status">{t('applicationReview.list.staleData')}</p>}
      {page && (
        <div className="flex items-center justify-between gap-3">
          <button className="rounded-lg border border-(--pickaroo-border) px-4 py-2 font-semibold disabled:opacity-50" type="button" disabled={offset === 0 || applications.loading} onClick={() => setOffset(value => Math.max(0, value - PAGE_SIZE))}>{t('applicationReview.list.previous')}</button>
          <span className="text-sm text-(--pickaroo-muted)">{t('applicationReview.list.total', { count: page.total })}</span>
          <button className="rounded-lg border border-(--pickaroo-border) px-4 py-2 font-semibold disabled:opacity-50" type="button" disabled={offset + PAGE_SIZE >= page.total || applications.loading} onClick={() => setOffset(value => value + PAGE_SIZE)}>{t('applicationReview.list.next')}</button>
        </div>
      )}
    </div>
  )
}

export default ApplicationList
