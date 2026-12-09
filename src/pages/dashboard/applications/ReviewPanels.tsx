import { useApolloClient } from '@apollo/client/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDateTime, formatDay, reviewErrorMessage } from '../../../applicationReview/helpers'
import { StoreApplicationDocumentUrlQuery } from '../../../applicationReview/operations'
import type { ApplicationReviewDetailFragment, StoreApplicationDocumentKind } from '../../../gql/graphql'
import StatusBadge from './StatusBadge'

type Review = ApplicationReviewDetailFragment

const formatBytes = (bytes?: number | null) => (bytes == null ? '' : bytes < 1_048_576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1_048_576).toFixed(1)} MB`)

/** Signed URLs are https; plain http is accepted only for a local development server. */
function isSafeDocumentUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))
  } catch {
    return false
  }
}

/**
 * Uploaded documents. "View" asks the API for a signed URL (it expires in 5 minutes and every request is audited),
 * opens it in a new tab right away and forgets it: the URL is never stored, shown or cached.
 */
export function DocumentList({ application }: { application: Review }) {
  const { t, i18n } = useTranslation()
  const client = useApolloClient()
  const [opening, setOpening] = useState<string | null>(null)
  const [error, setError] = useState('')

  async function open(kind: StoreApplicationDocumentKind, branchIndex: number | null | undefined, key: string) {
    setError('')
    setOpening(key)
    // The tab opens synchronously (a popup blocker only allows that) and is pointed at the URL once it arrives.
    const tab = window.open('', '_blank')
    if (tab) tab.opener = null
    try {
      const { data } = await client.query({ query: StoreApplicationDocumentUrlQuery, variables: { id: application.id, kind, branchIndex: branchIndex ?? null }, fetchPolicy: 'no-cache' })
      const url = data?.storeApplicationDocumentUrl.url
      if (!url || !isSafeDocumentUrl(url)) {
        tab?.close()
        setError(t('applicationReview.documents.badUrl'))
        return
      }
      if (tab) tab.location.href = url
      else window.open(url, '_blank', 'noopener,noreferrer')
    } catch (reason) {
      tab?.close()
      setError(reviewErrorMessage(reason, t))
    } finally {
      setOpening(null)
    }
  }

  const label = (kind: StoreApplicationDocumentKind, branchIndex?: number | null) => {
    const name = t(`storeApplication.documentKinds.${kind}`)
    if (branchIndex == null) return name
    return `${name} · ${application.branches[branchIndex]?.name || t('applicationReview.branchN', { number: branchIndex + 1 })}`
  }

  return (
    <section className="rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4 sm:p-5" aria-labelledby="review-documents">
      <h3 id="review-documents" className="mb-1 text-base font-semibold">{t('applicationReview.sections.DOCUMENTS')}</h3>
      <p className="mb-3 text-xs text-(--pickaroo-muted)">{t('applicationReview.documents.help')}</p>
      {error && <p className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900" role="alert">{error}</p>}
      {application.documents.length === 0 && <p className="text-sm text-(--pickaroo-muted)">{t('applicationReview.none')}</p>}
      <ul className="flex flex-col gap-2">
        {application.documents.map(doc => {
          const key = `${doc.kind}:${doc.branchIndex ?? ''}`
          const name = label(doc.kind, doc.branchIndex)
          return (
            <li key={key} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-(--pickaroo-border) p-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium">{name}</p>
                <p className="text-xs text-(--pickaroo-muted)">
                  {doc.status === 'UPLOADED'
                    ? [formatBytes(doc.bytes), doc.contentType, formatDateTime(doc.uploadedAt, i18n.language)].filter(Boolean).join(' · ')
                    : t(`storeApplication.documentStatus.${doc.status}`)}
                  {!doc.required && ` · ${t('storeApplication.documents.optional')}`}
                  {doc.issuedOn && ` · ${t('applicationReview.documents.issuedOn', { date: formatDay(doc.issuedOn, i18n.language) })}`}
                </p>
              </div>
              {doc.status === 'UPLOADED' && (
                <button
                  className="rounded-lg border border-(--pickaroo-border) px-3 py-2 font-medium disabled:opacity-50"
                  type="button"
                  aria-label={t('applicationReview.documents.viewLabel', { document: name })}
                  disabled={opening !== null}
                  onClick={() => void open(doc.kind, doc.branchIndex, key)}
                >
                  {opening === key ? t('applicationReview.documents.opening') : t('applicationReview.documents.view')}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** The reviewer's checklist. It is local to this screen: nothing is sent to or stored by the API. */
export function ReviewChecklist({ application }: { application: Review }) {
  const { t } = useTranslation()
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set())
  const items = [
    { key: 'rfc', label: t('applicationReview.checklist.rfc') },
    { key: 'holder', label: t('applicationReview.checklist.holder') },
    { key: 'id', label: t('applicationReview.checklist.id') },
    ...application.branches.map((branch, index) => ({
      key: `permit-${index}`,
      label: t('applicationReview.checklist.permit', { branch: branch.name || t('applicationReview.branchN', { number: index + 1 }) }),
    })),
  ]
  const toggle = (key: string) => setChecked(current => {
    const next = new Set(current)
    if (!next.delete(key)) next.add(key)
    return next
  })
  return (
    <section className="rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4 sm:p-5" aria-labelledby="review-checklist">
      <h3 id="review-checklist" className="mb-1 text-base font-semibold">{t('applicationReview.checklist.title')}</h3>
      <p className="mb-3 text-xs text-(--pickaroo-muted)">{t('applicationReview.checklist.help')}</p>
      <ul className="flex flex-col gap-2">
        {items.map(item => (
          <li key={item.key}>
            <label className="flex items-start gap-2 text-sm">
              <input className="mt-1" type="checkbox" checked={checked.has(item.key)} onChange={() => toggle(item.key)} />
              <span>{item.label}</span>
            </label>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-(--pickaroo-muted)" role="status">{t('applicationReview.checklist.progress', { done: checked.size, total: items.length })}</p>
    </section>
  )
}

export function StatusHistory({ application }: { application: Review }) {
  const { t, i18n } = useTranslation()
  const entries = [...application.statusHistory].reverse()
  return (
    <section className="rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4 sm:p-5" aria-labelledby="review-history">
      <h3 id="review-history" className="mb-3 text-base font-semibold">{t('applicationReview.history.title')}</h3>
      <ol className="flex flex-col gap-3">
        {entries.map((entry, index) => (
          <li key={`${entry.at}-${index}`} className="text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={entry.status} />
              <span className="text-xs text-(--pickaroo-muted)">{formatDateTime(entry.at, i18n.language)}</span>
            </div>
            <p className="mt-1 text-xs text-(--pickaroo-muted)">{entry.actorName ? t('applicationReview.history.by', { name: entry.actorName }) : t('applicationReview.history.byApplicant')}</p>
            {entry.reason && <p className="mt-1">{entry.reason}</p>}
            {entry.reasons.length > 0 && (
              <ul className="mt-1 list-disc pl-5">
                {entry.reasons.map((reason, reasonIndex) => (
                  <li key={reasonIndex}><span className="font-medium">{t(`applicationReview.sections.${reason.section}`)}</span>{reason.field ? ` (${reason.field})` : ''}: {reason.message}</li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}
