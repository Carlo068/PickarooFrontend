import { useApolloClient } from '@apollo/client/react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router'
import { landingPath } from '../auth/access'
import { useAuth } from '../auth/useAuth'
import LanguageSwitch from '../components/LanguageSwitch'
import AuthShell from '../components/AuthShell'
import { errorKey, hasErrorCode } from '../graphql/errors'
import { ResendCustomerVerificationMutation } from '../graphql/operations'
import { useDocumentTitle } from '../i18n/useDocumentTitle'

const inputClass = 'form-control'

const LOGIN_REQUEST_TIMEOUT_MS = 90_000
const LOGIN_SLOW_NOTICE_MS = 12_000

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
  const [errorMessageKey, setErrorMessageKey] = useState<string | null>(null)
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
      <div className="grid min-h-screen place-items-center bg-canvas text-body" role="status">
        {t('auth.loading')}
      </div>
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const submittedEmail = email.trim()
    const submittedPassword = password
    // The password is not kept in component state after submit, whatever the outcome.
    setPassword('')
    setSubmitting(true)
    setSlowLogin(false)
    setErrorMessageKey(null)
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
        setErrorMessageKey(controller.signal.aborted ? 'login.requestTimedOut' : errorKey(error))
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

  return (
    <AuthShell>
      <form className="flex w-full min-w-0 max-w-sm flex-col gap-5" onSubmit={handleSubmit} aria-busy={submitting}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-display-promo font-bold">{t('login.title')}</h1>
          <LanguageSwitch />
        </div>

        {expired && (
          <p className="notice notice-warning" role="status">{t('login.sessionExpired')}</p>
        )}
        {errorMessageKey && (
          <p className="notice notice-negative" role="alert">{t(errorMessageKey)}</p>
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
          <label className="flex flex-col gap-2 text-sm font-medium">
            <span>{t('login.email')}</span>
            <input className={inputClass} type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </label>

          <label className="flex flex-col gap-2 text-sm font-medium">
            <span>{t('login.password')}</span>
            <input className={inputClass} type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </label>

          <button className="btn-primary btn-lg mt-2" type="submit">
            {submitting ? t('login.submitting') : t('login.submit')}
          </button>
        </fieldset>

        <Link className="text-center text-sm font-medium underline underline-offset-4" to="/password-recovery">{t('identity.forgotPassword')}</Link>
        <div className="flex flex-col gap-3 border-t border-canvas-soft pt-5">
          <Link className="btn-secondary" to="/registro">{t('login.createAccount')}</Link>
          <Link className="text-center text-sm text-body hover:text-text" to="/">{t('login.backToStore')}</Link>
        </div>
      </form>
    </AuthShell>
  )
}

export default LoginPage
