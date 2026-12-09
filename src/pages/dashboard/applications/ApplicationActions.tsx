import { useMutation } from '@apollo/client/react'
import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useFragment as unmask } from '../../../gql'
import { isStaleError, reviewErrorMessage } from '../../../applicationReview/helpers'
import {
  ApplicationReviewDetail,
  ApproveStoreApplicationMutation,
  RejectStoreApplicationMutation,
  RequestStoreApplicationChangesMutation,
  StartStoreApplicationReviewMutation,
} from '../../../applicationReview/operations'
import type { ApplicationReviewDetailFragment, ApproveStoreApplicationMutation as ApproveResult, StoreApplicationReviewSection } from '../../../gql/graphql'

type Review = ApplicationReviewDetailFragment
export type ApprovalResult = Omit<ApproveResult['approveStoreApplication'], 'application'>

const SECTIONS: StoreApplicationReviewSection[] = ['COMPANY', 'LEGAL_REPRESENTATIVE', 'BRANCHES', 'BANK', 'EMPLOYEES', 'DOCUMENTS', 'CONSENTS', 'OTHER']
const MAX_REASONS = 30
const MAX_MESSAGE = 1000
const MAX_FIELD = 200
const REFRESH_COUNT = ['PendingStoreApplicationsCount']

type Dialog = 'changes' | 'reject' | 'approve' | null
interface ReasonDraft { id: number; section: StoreApplicationReviewSection; field: string; message: string }

const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [href]'

/** Modal dialog: focus moves in on open and back to the trigger on close, Tab stays inside, Escape closes unless busy. */
function Modal({ titleId, title, busy, onClose, children }: { titleId: string; title: string; busy: boolean; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLElement>(null)
  const latest = useRef({ busy, onClose })
  useEffect(() => {
    latest.current = { busy, onClose }
  })

  useEffect(() => {
    const opener = document.activeElement
    dialog.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !latest.current.busy) latest.current.onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])

  function trapTab(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== 'Tab' || !dialog.current) return
    const focusable = [...dialog.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
    if (focusable.length === 0) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    const active = document.activeElement
    if (!dialog.current.contains(active) || (event.shiftKey && active === first)) {
      event.preventDefault()
      ;(event.shiftKey ? last : first).focus()
    } else if (!event.shiftKey && active === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4" role="presentation">
      <section ref={dialog} className="max-h-full w-full max-w-xl overflow-y-auto rounded-2xl bg-(--pickaroo-panel) p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby={titleId} onKeyDown={trapTab}>
        <h2 id={titleId} className="text-xl font-bold">{title}</h2>
        {children}
      </section>
    </div>
  )
}

const buttonClass = 'rounded-lg px-4 py-2 font-semibold disabled:opacity-50'
const primary = `${buttonClass} bg-(--pickaroo-coral) text-white`
const secondary = `${buttonClass} border border-(--pickaroo-border)`

interface Props {
  application: Review
  onUpdated: (application: Review) => void
  onApproved: (result: ApprovalResult) => void
  /** The API says the application is no longer in the expected state: reload it. */
  onStale: () => void
}

/** The review actions allowed by the application's status: take it, request changes, reject and approve. */
function ApplicationActions({ application, onUpdated, onApproved, onStale }: Props) {
  const { t } = useTranslation()
  const [dialog, setDialog] = useState<Dialog>(null)
  const [error, setError] = useState('')
  const [reasons, setReasons] = useState<ReasonDraft[]>([])
  const [reason, setReason] = useState('')
  const [invalid, setInvalid] = useState(false)
  const [nextId, setNextId] = useState(1)

  const options = { fetchPolicy: 'no-cache', refetchQueries: REFRESH_COUNT } as const
  const [start, starting] = useMutation(StartStoreApplicationReviewMutation, options)
  const [requestChanges, requesting] = useMutation(RequestStoreApplicationChangesMutation, options)
  const [reject, rejecting] = useMutation(RejectStoreApplicationMutation, options)
  const [approve, approving] = useMutation(ApproveStoreApplicationMutation, options)
  const busy = starting.loading || requesting.loading || rejecting.loading || approving.loading

  const canStart = application.status === 'SUBMITTED'
  const inReview = application.status === 'IN_REVIEW'
  const canComplete = application.status === 'APPROVED' && application.approval?.complete === false
  const hasActions = canStart || inReview || canComplete

  /** Shows the error; reloads when the API says the application changed (or when `reload` forces it). */
  function fail(reasonForError: unknown, reload = false) {
    setError(reviewErrorMessage(reasonForError, t))
    if (reload || isStaleError(reasonForError)) {
      setDialog(null)
      onStale()
    }
  }

  function openDialog(next: Exclude<Dialog, null>) {
    setError('')
    setInvalid(false)
    setReason('')
    if (next === 'changes') {
      setReasons([{ id: 0, section: 'COMPANY', field: '', message: '' }])
      setNextId(1)
    }
    setDialog(next)
  }

  async function takeReview() {
    setError('')
    try {
      const result = await start({ variables: { id: application.id } })
      const updated = unmask(ApplicationReviewDetail, result.data?.startStoreApplicationReview)
      if (updated) onUpdated(updated)
    } catch (failure) {
      fail(failure)
    }
  }

  async function sendChanges() {
    const complete = reasons.every(item => item.message.trim() && item.message.length <= MAX_MESSAGE && item.field.length <= MAX_FIELD)
    if (!complete || reasons.length === 0) {
      setInvalid(true)
      return
    }
    setError('')
    try {
      const result = await requestChanges({
        variables: {
          id: application.id,
          reasons: reasons.map(item => ({ section: item.section, field: item.field.trim() || null, message: item.message.trim() })),
        },
      })
      const updated = unmask(ApplicationReviewDetail, result.data?.requestStoreApplicationChanges)
      setDialog(null)
      if (updated) onUpdated(updated)
    } catch (failure) {
      fail(failure)
    }
  }

  async function sendRejection() {
    if (!reason.trim() || reason.length > MAX_MESSAGE) {
      setInvalid(true)
      return
    }
    setError('')
    try {
      const result = await reject({ variables: { id: application.id, reason: reason.trim() } })
      const updated = unmask(ApplicationReviewDetail, result.data?.rejectStoreApplication)
      setDialog(null)
      if (updated) onUpdated(updated)
    } catch (failure) {
      fail(failure)
    }
  }

  async function confirmApproval() {
    setError('')
    try {
      const result = await approve({ variables: { id: application.id } })
      const approved = result.data?.approveStoreApplication
      if (!approved) return
      const { application: updated, ...summary } = approved
      setDialog(null)
      onUpdated(unmask(ApplicationReviewDetail, updated))
      onApproved(summary)
    } catch (failure) {
      // A failed approval can leave the application half provisioned: always reload what the API now says.
      fail(failure, true)
    }
  }

  const patchReason = (id: number, patch: Partial<ReasonDraft>) => setReasons(list => list.map(item => item.id === id ? { ...item, ...patch } : item))
  const ownerName = [application.legalRepresentative?.firstName, application.legalRepresentative?.lastName].filter(Boolean).join(' ')
  const hasWarning = (code: string) => application.warnings.some(warning => warning.code === code)
  const invitedEmployees = application.employees.length

  if (!hasActions && !error) return null

  return (
    <div className="flex flex-col gap-3">
      {hasActions && <div className="flex flex-wrap gap-2">
        {canStart && <button className={primary} type="button" disabled={busy} onClick={() => void takeReview()}>{starting.loading ? t('applicationReview.actions.starting') : t('applicationReview.actions.start')}</button>}
        {inReview && <>
          <button className={secondary} type="button" disabled={busy} onClick={() => openDialog('changes')}>{t('applicationReview.actions.requestChanges')}</button>
          <button className={`${secondary} border-red-300 text-red-800`} type="button" disabled={busy} onClick={() => openDialog('reject')}>{t('applicationReview.actions.reject')}</button>
        </>}
        {(inReview || canComplete) && <button className={primary} type="button" disabled={busy} onClick={() => openDialog('approve')}>{canComplete ? t('applicationReview.actions.completeApproval') : t('applicationReview.actions.approve')}</button>}
      </div>}
      {error && !dialog && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900" role="alert">{error}</p>}

      {hasActions && dialog === 'changes' && (
        <Modal titleId="changes-title" title={t('applicationReview.changes.title')} busy={busy} onClose={() => setDialog(null)}>
          <p className="mt-2 text-sm text-(--pickaroo-muted)">{t('applicationReview.changes.help')}</p>
          <div className="mt-4 flex flex-col gap-4">
            {reasons.map((item, index) => (
              <fieldset key={item.id} className="rounded-xl border border-(--pickaroo-border) p-3">
                <legend className="px-1 text-sm font-semibold">{t('applicationReview.changes.reasonN', { number: index + 1 })}</legend>
                <label className="block text-sm font-semibold" htmlFor={`reason-section-${item.id}`}>{t('applicationReview.changes.section')}</label>
                <select id={`reason-section-${item.id}`} className="mt-1 w-full rounded-lg border border-(--pickaroo-border) bg-white px-3 py-2" value={item.section} onChange={event => patchReason(item.id, { section: event.target.value as StoreApplicationReviewSection })}>
                  {SECTIONS.map(section => <option key={section} value={section}>{t(`applicationReview.sections.${section}`)}</option>)}
                </select>
                <label className="mt-3 block text-sm font-semibold" htmlFor={`reason-field-${item.id}`}>{t('applicationReview.changes.field')}</label>
                <input id={`reason-field-${item.id}`} className="mt-1 w-full rounded-lg border border-(--pickaroo-border) px-3 py-2" maxLength={MAX_FIELD} placeholder="company.rfc" value={item.field} onChange={event => patchReason(item.id, { field: event.target.value })} />
                <label className="mt-3 block text-sm font-semibold" htmlFor={`reason-message-${item.id}`}>{t('applicationReview.changes.message')}</label>
                <textarea id={`reason-message-${item.id}`} className="mt-1 w-full rounded-lg border border-(--pickaroo-border) px-3 py-2" rows={3} maxLength={MAX_MESSAGE} value={item.message} aria-invalid={invalid && !item.message.trim()} onChange={event => patchReason(item.id, { message: event.target.value })} />
                {invalid && !item.message.trim() && <p className="mt-1 text-sm text-red-800" role="alert">{t('applicationReview.messageRequired')}</p>}
                {reasons.length > 1 && <button className="mt-2 text-sm font-semibold underline" type="button" onClick={() => setReasons(list => list.filter(entry => entry.id !== item.id))}>{t('applicationReview.changes.remove', { number: index + 1 })}</button>}
              </fieldset>
            ))}
          </div>
          {reasons.length < MAX_REASONS && <button className="mt-3 text-sm font-semibold underline" type="button" onClick={() => { setReasons(list => [...list, { id: nextId, section: 'COMPANY', field: '', message: '' }]); setNextId(value => value + 1) }}>{t('applicationReview.changes.add')}</button>}
          {error && <p className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900" role="alert">{error}</p>}
          <div className="mt-6 flex justify-end gap-3">
            <button className={secondary} type="button" disabled={busy} onClick={() => setDialog(null)}>{t('applicationReview.cancel')}</button>
            <button className={primary} type="button" disabled={busy} onClick={() => void sendChanges()}>{requesting.loading ? t('applicationReview.sending') : t('applicationReview.changes.send')}</button>
          </div>
        </Modal>
      )}

      {hasActions && dialog === 'reject' && (
        <Modal titleId="reject-title" title={t('applicationReview.reject.title')} busy={busy} onClose={() => setDialog(null)}>
          <p className="mt-2 text-sm text-(--pickaroo-muted)">{t('applicationReview.reject.help')}</p>
          <label className="mt-4 block text-sm font-semibold" htmlFor="reject-reason">{t('applicationReview.reject.reason')}</label>
          <textarea id="reject-reason" className="mt-1 w-full rounded-lg border border-(--pickaroo-border) px-3 py-2" rows={4} maxLength={MAX_MESSAGE} value={reason} aria-invalid={invalid && !reason.trim()} onChange={event => setReason(event.target.value)} />
          {invalid && !reason.trim() && <p className="mt-1 text-sm text-red-800" role="alert">{t('applicationReview.messageRequired')}</p>}
          {error && <p className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900" role="alert">{error}</p>}
          <div className="mt-6 flex justify-end gap-3">
            <button className={secondary} type="button" disabled={busy} onClick={() => setDialog(null)}>{t('applicationReview.cancel')}</button>
            <button className={`${buttonClass} bg-red-700 text-white`} type="button" disabled={busy} onClick={() => void sendRejection()}>{rejecting.loading ? t('applicationReview.sending') : t('applicationReview.reject.confirm')}</button>
          </div>
        </Modal>
      )}

      {hasActions && dialog === 'approve' && (
        <Modal titleId="approve-title" title={t('applicationReview.approve.title')} busy={busy} onClose={() => setDialog(null)}>
          <p className="mt-2 text-sm text-(--pickaroo-muted)">{t('applicationReview.approve.intro')}</p>
          <ul className="mt-4 flex list-disc flex-col gap-2 pl-5 text-sm">
            <li>{t('applicationReview.approve.stores', { count: application.branches.length })}
              {application.branches.length > 0 && <ul className="list-[circle] pl-5 text-(--pickaroo-muted)">{application.branches.map((branch, index) => <li key={index}>{branch.name || t('applicationReview.branchN', { number: index + 1 })}</li>)}</ul>}
            </li>
            <li>{t('applicationReview.approve.owner', { name: ownerName || application.applicantEmail, email: application.legalRepresentative?.email ?? application.applicantEmail })}{hasWarning('APPLICANT_HAS_ACCOUNT') && ` ${t('applicationReview.approve.ownerExisting')}`}</li>
            <li>{t('applicationReview.approve.invitations', { count: invitedEmployees })}
              {application.warnings.some(warning => warning.code === 'EMPLOYEE_HAS_ACCOUNT') && ` ${t('applicationReview.approve.employeesExisting')}`}
            </li>
          </ul>
          <p className="mt-4 text-sm">{t('applicationReview.approve.inactive')}</p>
          {application.warnings.length > 0 && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{t('applicationReview.approve.hasWarnings', { count: application.warnings.length })}</p>}
          {error && <p className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900" role="alert">{error}</p>}
          <div className="mt-6 flex justify-end gap-3">
            <button className={secondary} type="button" disabled={busy} onClick={() => setDialog(null)}>{t('applicationReview.cancel')}</button>
            <button className={primary} type="button" disabled={busy} onClick={() => void confirmApproval()}>{approving.loading ? t('applicationReview.sending') : t('applicationReview.approve.confirm')}</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

export default ApplicationActions
