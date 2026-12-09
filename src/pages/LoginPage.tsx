import { useApolloClient } from '@apollo/client/react'
import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FocusEvent, FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router'
import { landingPath } from '../auth/access'
import { useAuth } from '../auth/useAuth'
import LanguageSwitch from '../components/LanguageSwitch'
import AuthShell from '../components/AuthShell'
import { CopyErrorDetails } from '../components/ErrorNotice'
import { FormSkeleton } from '../components/Skeleton'
import { validatesOnBlur } from '../forms/blur'
import { TextField } from '../forms/TextField'
import { errorKey, hasErrorCode } from '../graphql/errors'
import { ResendCustomerVerificationMutation } from '../graphql/operations'
import { useDocumentTitle } from '../i18n/useDocumentTitle'

const LOGIN_REQUEST_TIMEOUT_MS = 90_000
const LOGIN_SLOW_NOTICE_MS = 12_000

type Field = 'email' | 'password'
const ORDER: Field[] = ['email', 'password']

function validate(form: Record<Field, string>): Partial<Record<Field, string>> {
  return {
    email: !form.email.trim() ? 'login.emailRequired' : /^\S+@\S+$/.test(form.email.trim()) ? undefined : 'errors.INVALID_EMAIL',
    password: form.password ? undefined : 'login.passwordRequired',
  }
}

export function LoginPage() {
  const { t } = useTranslation()
  useDocumentTitle('meta.loginTitle')
  const { status, unreachable, access, signIn, sessionExpired, clearSessionExpired } = useAuth()
  const [params] = useSearchParams()
  const next = params.get('next')
  // The invitation page passes the invited e-mail in the navigation state (never in the URL).
  const prefilledEmail = (useLocation().state as { email?: unknown } | null)?.email
  // The expired notice is one-time: captured on first render, then the flag is cleared.
  const [expired] = useState(sessionExpired)
  const [email, setEmail] = useState(typeof prefilledEmail === 'string' ? prefilledEmail : '')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [slowLogin, setSlowLogin] = useState(false)
  const [failure, setFailure] = useState<{ key: string; cause?: unknown } | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<Field, string>>>({})
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null)
  const [resend, setResend] = useState<{ status: 'idle' | 'sending' | 'sent' | 'failed'; errorKey?: string }>({ status: 'idle' })
  const client = useApolloClient()
  const pendingLogin = useRef<AbortController | null>(null)

  useEffect(() => () => {
    pendingLogin.current?.abort()
    pendingLogin.current = null
  }, [])

  useEffect(() => {
    if (expired) clearSessionExpired()
  }, [expired, clearSessionExpired])

  if (status === 'signedIn') return <Navigate to={landingPath(access, next)} replace />
  if (status === 'loading' && !unreachable) {
    return (
      <AuthShell><FormSkeleton label={t('auth.loading')} /></AuthShell>
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const errors = validate({ email, password })
    setFieldErrors(errors)
    const firstInvalid = ORDER.find(field => errors[field])
    if (firstInvalid) return document.getElementById(`login-${firstInvalid}`)?.focus()
    const submittedEmail = email.trim()
    const submittedPassword = password
    // The password is not kept in component state after submit, whatever the outcome.
    setPassword('')
    setSubmitting(true)
    setSlowLogin(false)
    setFailure(null)
    setUnverifiedEmail(null)
    setResend({ status: 'idle' })
    const controller = new AbortController()
    pendingLogin.current = controller
    const requestTimeout = window.setTimeout(() => controller.abort(), LOGIN_REQUEST_TIMEOUT_MS)
    const slowNotice = window.setTimeout(() => {
      if (pendingLogin.current === controller) setSlowLogin(true)
    }, LOGIN_SLOW_NOTICE_MS)
    try {
      await signIn(submittedEmail, submittedPassword, controller.signal)
    } catch (error) {
      if (pendingLogin.current === controller) {
        setFailure(controller.signal.aborted ? { key: 'login.requestTimedOut' } : { key: errorKey(error), cause: error })
        if (hasErrorCode(error, 'EMAIL_NOT_VERIFIED')) setUnverifiedEmail(submittedEmail)
      }
    } finally {
      window.clearTimeout(requestTimeout)
      window.clearTimeout(slowNotice)
      if (pendingLogin.current === controller) {
        pendingLogin.current = null
        setSubmitting(false)
        setSlowLogin(false)
      }
    }
  }

  async function resendVerification() {
    if (!unverifiedEmail || resend.status === 'sending') return
    setResend({ status: 'sending' })
    try {
      await client.mutate({ mutation: ResendCustomerVerificationMutation, variables: { email: unverifiedEmail }, fetchPolicy: 'no-cache' })
      setResend({ status: 'sent' })
    } catch (error) {
      setResend({ status: 'failed', errorKey: errorKey(error) })
    }
  }

  /** The behaviour of a field: checked when it is left, clean again as soon as it is edited. */
  const field = (name: Field, set: (value: string) => void) => ({
    id: `login-${name}`,
    error: fieldErrors[name] && t(fieldErrors[name]),
    onBlur: (event: FocusEvent) => {
      if (!submitting && validatesOnBlur(event)) setFieldErrors(current => ({ ...current, [name]: validate({ email, password })[name] }))
    },
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      set(event.target.value)
      setFieldErrors(current => ({ ...current, [name]: undefined }))
    },
  })

  return (
    <AuthShell>
      <form className="flex w-full min-w-0 max-w-sm flex-col gap-5" onSubmit={handleSubmit} noValidate aria-busy={submitting}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-display-promo font-bold">{t('login.title')}</h1>
          <LanguageSwitch />
        </div>

        {expired && (
          <p className="notice notice-warning" role="status">{t('login.sessionExpired')}</p>
        )}
        {failure && (
          <div className="notice notice-negative">
            <p role="alert">{t(failure.key)}</p>
            {failure.cause !== undefined && <CopyErrorDetails error={failure.cause} operation="Login" />}
          </div>
        )}
        {slowLogin && submitting && (
          <p className="text-sm text-body" role="status">{t('login.takingLonger')}</p>
        )}
        {unverifiedEmail && (
          <div className="flex flex-col gap-2">
            <button className="btn-secondary" type="button" aria-disabled={resend.status === 'sending'} onClick={() => void resendVerification()}>
              {resend.status === 'sending' ? t('identity.resendingVerification') : t('identity.resend')}
            </button>
            {resend.status === 'sent' && <p className="notice notice-positive" role="status">{t('identity.resendNotice')}</p>}
            {resend.status === 'failed' && resend.errorKey && <p className="notice notice-negative" role="alert">{t(resend.errorKey)}</p>}
          </div>
        )}

        <fieldset className="flex flex-col gap-4" disabled={submitting}>
          <TextField label={t('login.email')} type="email" autoComplete="email" value={email} {...field('email', setEmail)} />
          <TextField label={t('login.password')} type="password" autoComplete="current-password" value={password} {...field('password', setPassword)} />

          <button className="btn-primary btn-lg mt-2" type="submit">
            {submitting ? t('login.submitting') : t('login.submit')}
          </button>
        </fieldset>

        <Link className="btn-text self-center" to="/password-recovery">{t('identity.forgotPassword')}</Link>
        <div className="flex flex-col gap-3 border-t border-canvas-soft pt-5">
          <Link className="btn-secondary" to="/registro">{t('login.createAccount')}</Link>
          <Link className="btn-text self-center" to="/">{t('login.backToStore')}</Link>
        </div>
      </form>
    </AuthShell>
  )
}

export default LoginPage
