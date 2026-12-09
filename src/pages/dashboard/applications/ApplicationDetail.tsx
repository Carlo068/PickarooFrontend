import { useQuery } from '@apollo/client/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useFragment as unmask } from '../../../gql'
import { applicationName, formatDateTime, reviewErrorMessage } from '../../../applicationReview/helpers'
import { ApplicationReviewDetail, StoreApplicationReviewQuery } from '../../../applicationReview/operations'
import type { ApplicationReviewDetailFragment } from '../../../gql/graphql'
import ApplicationActions from './ApplicationActions'
import type { ApprovalResult } from './ApplicationActions'
import ApplicationSections from './ApplicationSections'
import { DocumentList, ReviewChecklist, StatusHistory } from './ReviewPanels'
import StatusBadge from './StatusBadge'

type Review = ApplicationReviewDetailFragment

/** What an approval left to do: a notice per account that already existed or whose email failed. */
function ApprovalSummary({ result }: { result: ApprovalResult }) {
  const { t } = useTranslation()
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900" role="status">
      <p className="font-semibold">{t(result.provisioningComplete ? 'applicationReview.approved.done' : 'applicationReview.approved.incomplete', { count: result.storeIds.length })}</p>
      {result.notices.length > 0 && (
        <ul className="mt-2 list-disc pl-5">
          {result.notices.map((notice, index) => (
            <li key={index}>{t(`applicationReview.notices.${notice.code}`, { defaultValue: t('applicationReview.notices.generic'), email: notice.email ?? '', role: notice.role ?? '' })}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Warnings({ application }: { application: Review }) {
  const { t } = useTranslation()
  if (application.warnings.length === 0) return null
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="status">
      <p className="font-semibold">{t('applicationReview.warnings.title')}</p>
      <ul className="mt-2 list-disc pl-5">
        {application.warnings.map((warning, index) => (
          <li key={index}>{t(`applicationReview.warnings.${warning.code}`, { defaultValue: t('applicationReview.warnings.generic'), field: warning.field })}</li>
        ))}
      </ul>
    </div>
  )
}

/** One application for the reviewer. Mounted with `key={id}` so the checklist and notices never carry over. */
function ApplicationDetail({ id }: { id: string }) {
  const { t, i18n } = useTranslation()
  const query = useQuery(StoreApplicationReviewQuery, { variables: { id }, fetchPolicy: 'no-cache', notifyOnNetworkStatusChange: true })
  const [updated, setUpdated] = useState<Review | null>(null)
  const [approval, setApproval] = useState<ApprovalResult | null>(null)
  const loaded = unmask(ApplicationReviewDetail, query.data?.storeApplication)
  const application = updated ?? loaded

  async function reload() {
    // `updated` is replaced only by a successful reload: a failed one keeps the newest state already known.
    const result = await query.refetch().catch(() => null)
    const fresh = unmask(ApplicationReviewDetail, result?.data?.storeApplication)
    if (fresh) setUpdated(fresh)
  }

  const back = <Link className="text-sm font-semibold underline" to="/app/admin/solicitudes">{t('applicationReview.back')}</Link>

  if (!application) {
    if (query.error) {
      return (
        <div className="flex flex-col gap-3">
          {back}
          <div className="state-box" role="alert">
            <p>{reviewErrorMessage(query.error, t)}</p>
            <button className="font-semibold underline" type="button" onClick={() => void query.refetch()}>{t('applicationReview.retry')}</button>
          </div>
        </div>
      )
    }
    return <p role="status" className="py-8 text-center text-(--pickaroo-muted)">{t('applicationReview.detail.loading')}</p>
  }

  const lang = i18n.language
  return (
    <div className="flex flex-col gap-5">
      {back}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-bold">{applicationName({ ...application.company, applicantEmail: application.applicantEmail })}</h2>
          <p className="text-sm text-(--pickaroo-muted)">{application.applicantEmail}</p>
          <p className="mt-1 text-xs text-(--pickaroo-muted)">
            {t('applicationReview.detail.submitted', { date: formatDateTime(application.submittedAt, lang) || '—' })}
            {application.reviewer?.name && ` · ${t('applicationReview.detail.reviewer', { name: application.reviewer.name })}`}
          </p>
        </div>
        <StatusBadge status={application.status} />
      </header>

      {query.error && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900" role="alert">{reviewErrorMessage(query.error, t)}</p>}
      {approval && <ApprovalSummary result={approval} />}
      <ApplicationActions application={application} onUpdated={setUpdated} onApproved={setApproval} onStale={() => void reload()} />
      <Warnings application={application} />

      <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(320px,.7fr)]">
        <ApplicationSections application={application} />
        <div className="flex flex-col gap-4">
          <DocumentList application={application} />
          <ReviewChecklist application={application} />
          <StatusHistory application={application} />
        </div>
      </div>
    </div>
  )
}

export default ApplicationDetail
