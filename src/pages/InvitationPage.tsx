import { useApolloClient } from '@apollo/client/react'
import { useEffect, useRef, useState } from 'react'
import type { FocusEvent, FormEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { landingPath } from '../auth/access'
import { useAuth } from '../auth/useAuth'
import LanguageSwitch from '../components/LanguageSwitch'
import AuthShell from '../components/AuthShell'
import { CopyErrorDetails } from '../components/ErrorNotice'
import { FormSkeleton } from '../components/Skeleton'
import { validatesOnBlur } from '../forms/blur'
import { FieldError } from '../forms/FieldError'
import type { StoreInvitationQuery } from '../gql/graphql'
import { errorExtensions, errorMessage, hasErrorCode } from '../graphql/errors'
import i18n from '../i18n'
import { useDocumentTitle } from '../i18n/useDocumentTitle'
import {
  AcceptStoreInvitationForAccountMutation,
  AcceptStoreInvitationMutation,
  StoreInvitationQuery as StoreInvitationDocument,
} from '../invitation/operations'

type Preview = StoreInvitationQuery['storeInvitation']
type Outcome = { status: 'ready'; preview: Preview } | { status: 'failed'; cause: unknown }
type Field = 'name' | 'password' | 'confirm' | 'privacy'
type FieldErrors = Partial<Record<Field, string>>

const input = 'form-control'
const button = 'btn-primary btn-lg'
const card = 'flex w-full min-w-0 max-w-sm flex-col gap-5'
const PASSWORD_MIN = 10
const PASSWORD_MAX = 1024
const NAME_MAX = 120
const ORDER: Field[] = ['name', 'password', 'confirm', 'privacy']
const ENDED = ['INVITATION_NOT_FOUND', 'INVITATION_EXPIRED', 'INVITATION_USED']
const ENDED_TEXT: Record<string, string> = { INVITATION_NOT_FOUND: 'notFound', INVITATION_EXPIRED: 'expired', INVITATION_USED: 'used' }
const ROLES = ['OWNER', 'MANAGER', 'STAFF', 'DELIVERY', 'ADMIN', 'CUSTOMER']

const roleLabel = (role: unknown) => typeof role === 'string' && ROLES.includes(role) ? i18n.t(`invitation.roles.${role}`) : i18n.t('invitation.roles.UNKNOWN')

/** Text of a failed acceptance: the role conflict names both roles in the user's language, the rest goes by `extensions.code`. */
function acceptError(cause: unknown): string {
  const [first] = errorExtensions(cause)
  if (first?.code === 'INVITATION_ROLE_CONFLICT') {
    return i18n.t('errors.INVITATION_ROLE_CONFLICT', { currentRole: roleLabel(first.currentRole), role: roleLabel(first.role) })
  }
  return errorMessage(cause)
}

/** The field errors the API reports as `VALIDATION_ERROR` violations (`{ field, rule }`). */
function violationErrors(cause: unknown): FieldErrors {
  const errors: FieldErrors = {}
  for (const extensions of errorExtensions(cause)) {
    if (extensions.code !== 'VALIDATION_ERROR' || !Array.isArray(extensions.violations)) continue
    for (const violation of extensions.violations as Array<{ field?: unknown; rule?: unknown }>) {
      if (violation?.field === 'name' && !errors.name) errors.name = violation.rule === 'TOO_LONG' ? 'invitation.fieldErrors.nameTooLong' : 'invitation.fieldErrors.nameRequired'
      if (violation?.field === 'privacyNotice' && !errors.privacy) errors.privacy = 'invitation.fieldErrors.privacyRequired'
    }
  }
  return errors
}

/** The privacy notice the user saw is not the current one any more: the preview must be loaded again. */
function privacyVersionChanged(cause: unknown): boolean {
  return errorExtensions(cause).some(extensions => Array.isArray(extensions.violations)
    && (extensions.violations as Array<{ field?: unknown; rule?: unknown }>).some(violation => violation?.field === 'privacyNotice' && violation.rule === 'LEGAL_VERSION_MISMATCH'))
}

function Shell({ title, children }: { title: string; children: ReactNode }) {
  return <AuthShell>
    <div className={card}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-title-card font-bold md:text-display-promo">{title}</h1>
        <LanguageSwitch />
      </div>
      {children}
    </div>
  </AuthShell>
}

/** /invitacion/:token: accepts a store invitation (PIC-146 e-mails link here). Public: no session is needed. */
export default function InvitationPage() {
  const { token = '' } = useParams()
  // Keyed by the token: another link starts from a clean load and a clean form.
  return <InvitationLoader key={token} token={token} />
}

function InvitationLoader({ token }: { token: string }) {
  const { t } = useTranslation()
  useDocumentTitle('meta.invitationTitle')
  const client = useApolloClient()
  // The outcome belongs to the load attempt that produced it; a newer attempt shows the loading screen again.
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ attempt: number; outcome: Outcome } | null>(null)

  useEffect(() => {
    let current = true
    client.query({ query: StoreInvitationDocument, variables: { token }, fetchPolicy: 'no-cache' })
      .then(({ data }) => { if (current) setResult({ attempt, outcome: data ? { status: 'ready', preview: data.storeInvitation } : { status: 'failed', cause: null } }) })
      .catch(cause => { if (current) setResult({ attempt, outcome: { status: 'failed', cause } }) })
    return () => { current = false }
  }, [client, token, attempt])

  if (result?.attempt !== attempt) return <Shell title={t('invitation.title')}><FormSkeleton label={t('invitation.loading')} /></Shell>
  const { outcome } = result
  if (outcome.status === 'failed') return <Failed cause={outcome.cause} onRetry={() => setAttempt(n => n + 1)} />
  return <Invitation key={token} token={token} preview={outcome.preview} onEnded={cause => setResult({ attempt, outcome: { status: 'failed', cause } })} onReload={() => setAttempt(n => n + 1)} />
}

function Failed({ cause, onRetry }: { cause: unknown; onRetry: () => void }) {
  const { t } = useTranslation()
  const ended = ENDED.find(code => hasErrorCode(cause, code))
  if (ended) {
    const text = ENDED_TEXT[ended]
    return <Shell title={t(`invitation.${text}.title`)}>
      <p role="alert">{t(`invitation.${text}.text`)}</p>
      {ended === 'INVITATION_USED' && <Link className={button} to="/login">{t('identity.goLogin')}</Link>}
      <Link className="btn-text self-center" to="/">{t('invitation.backToStore')}</Link>
    </Shell>
  }
  return <Shell title={t('invitation.title')}>
    <div className="notice notice-negative">
      <p role="alert">{errorMessage(cause)}</p>
      <CopyErrorDetails error={cause} operation="StoreInvitation" />
    </div>
    <button type="button" className={button} onClick={onRetry}>{t('invitation.retry')}</button>
  </Shell>
}

function Summary({ preview }: { preview: Preview }) {
  const { t } = useTranslation()
  return <dl className="flex flex-col gap-3 rounded-2xl bg-canvas-softer p-4 text-sm">
    {preview.tradeName && <div><dt className="text-body">{t('invitation.tradeName')}</dt><dd className="font-medium">{preview.tradeName}</dd></div>}
    {preview.stores.length > 0 && <div>
      <dt className="text-body">{t('invitation.stores')}</dt>
      <dd><ul className="list-disc pl-5">{preview.stores.map(store => <li key={store.id}>{store.name}</li>)}</ul></dd>
    </div>}
    <div><dt className="text-body">{t('invitation.role')}</dt><dd className="font-medium">{roleLabel(preview.role)}</dd></div>
  </dl>
}

function PrivacyConsent({ preview, checked, error, onChange, inputRef }: {
  preview: Preview; checked: boolean; error?: string; onChange: (checked: boolean) => void; inputRef?: (node: HTMLInputElement | null) => void
}) {
  const { t } = useTranslation()
  return <div className="flex flex-col gap-1">
    <label className="flex min-h-11 items-start gap-2 py-2" htmlFor="invitation-privacy">
      <input id="invitation-privacy" ref={inputRef} type="checkbox" className="mt-1 shrink-0" checked={checked} aria-invalid={error ? true : undefined}
        aria-describedby={error ? 'invitation-privacy-error' : undefined} onChange={event => onChange(event.target.checked)} />
      <span>
        {t('invitation.privacyNotice')}{' '}
        <Link className="font-medium underline underline-offset-4" to="/legal/privacy-notice" target="_blank" rel="noopener">{t('invitation.readText')}</Link>
        {preview.privacyNoticeVersion && <small className="block text-sm text-body">{t('invitation.privacyVersion', { version: preview.privacyNoticeVersion })}</small>}
      </span>
    </label>
    {error && <FieldError id="invitation-privacy-error">{t(error)}</FieldError>}
  </div>
}

/** The consent the API wants back: the current version the preview named, only when the notice is required. */
function consentFor(preview: Preview) {
  return preview.privacyNoticeRequired ? { accepted: true, version: preview.privacyNoticeVersion ?? null } : undefined
}

interface InvitationProps {
  token: string
  preview: Preview
  /** The invitation ended while it was open (expired, used, replaced): show that screen. */
  onEnded: (cause: unknown) => void
  /** The preview is stale (an account appeared for the e-mail): load it again. */
  onReload: () => void
}

function Invitation({ token, preview, onEnded, onReload }: InvitationProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const client = useApolloClient()
  const { status, user, unreachable, adoptSession, signOut } = useAuth()
  const [name, setName] = useState(preview.name ?? '')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [privacy, setPrivacy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [apiError, setApiError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  // True once a failed submit has emptied the password fields: the user must type them again.
  const [reenter, setReenter] = useState(false)
  const refs = useRef<Partial<Record<Field, HTMLInputElement | null>>>({})
  const alertRef = useRef<HTMLParagraphElement>(null)
  // Focus moves after the form is enabled again (a disabled field cannot take focus).
  const focusAfter = useRef<(() => void) | null>(null)
  useEffect(() => {
    if (submitting || !focusAfter.current) return
    focusAfter.current()
    focusAfter.current = null
  }, [submitting, apiError, fieldErrors])
  const here = `/invitacion/${encodeURIComponent(token)}`
  const loginTarget = `/login?next=${encodeURIComponent(here)}`

  /** Failures common to both acceptances: an ended or stale invitation changes the screen, the rest shows inline. */
  function handleFailure(cause: unknown) {
    if (ENDED.some(code => hasErrorCode(cause, code))) { onEnded(cause); return }
    if (hasErrorCode(cause, 'INVITATION_ACCOUNT_EXISTS') || privacyVersionChanged(cause)) { onReload(); return }
    const violations = violationErrors(cause)
    setFieldErrors(violations)
    const first = ORDER.find(field => violations[field])
    if (first) focusAfter.current = () => refs.current[first]?.focus()
    else {
      setApiError(acceptError(cause))
      focusAfter.current = () => (preview.accountExists ? alertRef.current : refs.current.password)?.focus()
    }
    setSubmitting(false)
  }

  async function finish(payload: Parameters<typeof adoptSession>[0]) {
    await adoptSession(payload)
    navigate(landingPath(payload.access, null), { replace: true })
  }

  function validate(): FieldErrors {
    const errors: FieldErrors = {}
    if (name.trim().length < 1) errors.name = 'invitation.fieldErrors.nameRequired'
    else if (name.trim().length > NAME_MAX) errors.name = 'invitation.fieldErrors.nameTooLong'
    if (password.length < PASSWORD_MIN) errors.password = 'identity.passwordMinimum'
    else if (password.length > PASSWORD_MAX) errors.password = 'identity.passwordMaximum'
    if (confirm !== password) errors.confirm = 'identity.passwordMismatch'
    if (preview.privacyNoticeRequired && !privacy) errors.privacy = 'invitation.fieldErrors.privacyRequired'
    return errors
  }

  function onBlur(field: Field, event: FocusEvent) {
    if (!submitting && validatesOnBlur(event)) setFieldErrors(current => ({ ...current, [field]: validate()[field] }))
  }

  async function createAccount(event: FormEvent) {
    event.preventDefault()
    setApiError(null)
    const errors = validate()
    setFieldErrors(errors)
    const firstInvalid = ORDER.find(field => errors[field])
    if (firstInvalid) { refs.current[firstInvalid]?.focus(); return }
    const submitted = password
    setSubmitting(true)
    // The password is not kept in component state after submit, whatever the outcome.
    setPassword(''); setConfirm(''); setReenter(true)
    try {
      const { data } = await client.mutate({
        mutation: AcceptStoreInvitationMutation,
        variables: { input: { token, name: name.trim(), password: submitted, privacyNotice: consentFor(preview) } },
        fetchPolicy: 'no-cache',
      })
      if (!data) throw new Error('Empty invitation response')
      await finish(data.acceptStoreInvitation)
    } catch (cause) { handleFailure(cause) }
  }

  async function acceptWithAccount(event: FormEvent) {
    event.preventDefault()
    setApiError(null)
    if (preview.privacyNoticeRequired && !privacy) {
      setFieldErrors({ privacy: 'invitation.fieldErrors.privacyRequired' })
      refs.current.privacy?.focus()
      return
    }
    setFieldErrors({})
    setSubmitting(true)
    try {
      const { data } = await client.mutate({
        mutation: AcceptStoreInvitationForAccountMutation,
        variables: { token, privacyNotice: consentFor(preview) },
        fetchPolicy: 'no-cache',
      })
      if (!data) throw new Error('Empty invitation response')
      await finish(data.acceptStoreInvitationForAccount)
    } catch (cause) { handleFailure(cause) }
  }

  async function switchAccount() {
    // signOut() sends the user to /login synchronously; the second navigation (same tick) replaces it with the invited login.
    const done = signOut()
    navigate(loginTarget, { replace: true, state: { email: preview.email } })
    await done
  }

  const alert = apiError && <p ref={alertRef} tabIndex={-1} role="alert" className="notice notice-negative outline-none">{apiError}</p>

  if (preview.accountExists) {
    if (status === 'loading' && !unreachable) return <Shell title={t('invitation.title')}><FormSkeleton label={t('invitation.loading')} /></Shell>
    const signedIn = status === 'signedIn' && !!user
    const sameAccount = signedIn && user.email.toLowerCase() === preview.email.toLowerCase()
    return <Shell title={t('invitation.title')}>
      <Summary preview={preview} />
      {sameAccount ? <form className="flex flex-col gap-4" onSubmit={event => void acceptWithAccount(event)} noValidate aria-busy={submitting}>
        <fieldset disabled={submitting} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
        <p>{t('invitation.signedInAs', { email: preview.email })}</p>
        {preview.privacyNoticeRequired && <PrivacyConsent preview={preview} checked={privacy} error={fieldErrors.privacy}
          inputRef={node => { refs.current.privacy = node }} onChange={checked => { setPrivacy(checked); setFieldErrors({}) }} />}
        {alert}
        <button className={button} type="submit" disabled={submitting}>{t(submitting ? 'invitation.accepting' : 'invitation.accept')}</button>
        </fieldset>
      </form> : <div className="flex flex-col gap-4">
        <p>{t(signedIn ? 'invitation.otherAccount' : 'invitation.accountExists', { email: preview.email })}</p>
        {signedIn
          ? <button className={button} type="button" onClick={() => void switchAccount()}>{t('invitation.switchAccount')}</button>
          : <Link className={button} to={loginTarget} state={{ email: preview.email }}>{t('invitation.signIn')}</Link>}
      </div>}
    </Shell>
  }

  const passwordType = showPassword ? 'text' : 'password'
  return <Shell title={t('invitation.title')}>
    <Summary preview={preview} />
    <form className="flex flex-col gap-4" onSubmit={event => void createAccount(event)} noValidate aria-busy={submitting}>
      <fieldset disabled={submitting} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium" htmlFor="invitation-name">{t('identity.name')}</label>
        <input id="invitation-name" ref={node => { refs.current.name = node }} className={`${input} w-full min-w-0`} type="text" autoComplete="name" value={name}
          aria-invalid={fieldErrors.name ? true : undefined} aria-describedby={fieldErrors.name ? 'invitation-name-error' : undefined}
          onBlur={event => onBlur('name', event)} onChange={event => { setName(event.target.value); setFieldErrors(current => ({ ...current, name: undefined })) }} />
        {fieldErrors.name && <FieldError id="invitation-name-error">{t(fieldErrors.name)}</FieldError>}
      </div>
      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium" htmlFor="invitation-email">{t('invitation.emailLabel')}</label>
        <input id="invitation-email" className={`${input} w-full min-w-0`} type="email" autoComplete="username" value={preview.email} readOnly aria-describedby="invitation-email-hint" />
        <small id="invitation-email-hint" className="text-sm text-body">{t('invitation.emailHint')}</small>
      </div>
      {(['password', 'confirm'] as const).map(field => {
        const error = fieldErrors[field]
        const errorId = `invitation-${field}-error`
        const describedBy = [field === 'password' ? 'invitation-password-hint' : null, error ? errorId : null].filter(Boolean).join(' ') || undefined
        return <div key={field} className="flex flex-col gap-2">
          <label className="text-sm font-medium" htmlFor={`invitation-${field}`}>{t(field === 'confirm' ? 'identity.confirmPassword' : 'identity.password')}</label>
          <div className="flex gap-2">
            <input id={`invitation-${field}`} ref={node => { refs.current[field] = node }} className={`${input} w-full min-w-0 flex-1`} type={passwordType} autoComplete="new-password"
              value={field === 'password' ? password : confirm} aria-invalid={error ? true : undefined} aria-describedby={describedBy}
              onBlur={event => onBlur(field, event)} onChange={event => { (field === 'password' ? setPassword : setConfirm)(event.target.value); setFieldErrors(current => ({ ...current, [field]: undefined })) }} />
            {field === 'password' && <button type="button" className="btn-secondary shrink-0 px-4 text-sm" aria-pressed={showPassword}
              aria-controls="invitation-password invitation-confirm" onClick={() => setShowPassword(current => !current)}>{t('identity.showPassword')}</button>}
          </div>
          {field === 'password' && <small id="invitation-password-hint" className="text-sm text-body">{t('identity.passwordHint')}</small>}
          {error && <FieldError id={errorId}>{t(error, { minLength: PASSWORD_MIN, maxLength: PASSWORD_MAX })}</FieldError>}
        </div>
      })}
      {preview.privacyNoticeRequired && <PrivacyConsent preview={preview} checked={privacy} error={fieldErrors.privacy}
        inputRef={node => { refs.current.privacy = node }} onChange={checked => { setPrivacy(checked); setFieldErrors(current => ({ ...current, privacy: undefined })) }} />}
      {alert}
      {reenter && !password && <p className="text-sm text-body">{t('invitation.reenterPassword')}</p>}
      <button className={button} type="submit" disabled={submitting}>{t(submitting ? 'invitation.accepting' : 'invitation.createAndAccept')}</button>
      </fieldset>
    </form>
  </Shell>
}
