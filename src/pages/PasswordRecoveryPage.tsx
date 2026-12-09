import { useApolloClient } from '@apollo/client/react'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import LanguageSwitch from '../components/LanguageSwitch'
import PickarooAuthBrand from '../components/PickarooAuthBrand'
import { useDocumentTitle } from '../i18n/useDocumentTitle'
import { RequestPasswordRecoveryMutation, ResetPasswordMutation } from '../graphql/operations'

const inputClass = 'rounded-lg border border-(--pickaroo-border) bg-(--pickaroo-panel) px-3 py-2 text-(--pickaroo-onyx) outline-none focus:border-(--pickaroo-orange) focus:ring-2 focus:ring-(--pickaroo-orange)/30 disabled:opacity-60'

function readRecoveryToken(): string {
  return new URLSearchParams(window.location.hash.slice(1)).get('token')?.trim() ?? ''
}

export default function PasswordRecoveryPage() {
  const { t } = useTranslation()
  const location = useLocation()
  const client = useApolloClient()
  const [token, setToken] = useState(readRecoveryToken)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const hasToken = token.length > 0
  const isResetRoute = location.pathname === '/reset-password'

  useDocumentTitle(hasToken ? 'identity.resetTitle' : 'identity.recoveryTitle')

  useEffect(() => {
    // The API sends the bearer token in the URL fragment. Remove it before any user interaction;
    // keep it in component memory only and never persist or log it.
    if (window.location.hash) window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
  }, [])

  async function handleRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      await client.mutate({ mutation: RequestPasswordRecoveryMutation, variables: { email: email.trim() }, fetchPolicy: 'no-cache' })
      setSent(true)
    } catch {
      setError(t('identity.recoveryUnavailable'))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (password.length < 10) { setError(t('identity.passwordMinimum')); return }
    if (password !== confirmation) { setError(t('identity.passwordMismatch')); return }
    setSubmitting(true)
    try {
      const { data } = await client.mutate({ mutation: ResetPasswordMutation, variables: { token, newPassword: password }, fetchPolicy: 'no-cache' })
      if (!data?.resetPassword) throw new Error('Recovery token was not accepted')
      setToken('')
      setPassword('')
      setConfirmation('')
      setCompleted(true)
    } catch {
      // The API intentionally returns the same result for expired, used, and malformed tokens.
      setToken('')
      setError(t('identity.recoveryInvalidLink'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-(--pickaroo-page) p-4">
      <section className="w-full max-w-md rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-6 shadow-sm">
        <PickarooAuthBrand />
        <div className="mb-5 flex items-center justify-between">
          <h1 className="text-2xl font-semibold">{hasToken ? t('identity.resetTitle') : t('identity.recoveryTitle')}</h1>
          <LanguageSwitch />
        </div>

        {completed ? <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900" role="status">{t('identity.passwordResetComplete')}</p>
          : isResetRoute && !hasToken ? <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm" role="alert">{error ?? t('identity.recoveryInvalidLink')}</p>
          : hasToken ? <form className="grid gap-4" onSubmit={handleReset} aria-busy={submitting}>
            <label className="grid gap-1"><span>{t('identity.resetNewPassword')}</span><input className={inputClass} type="password" autoComplete="new-password" required minLength={10} maxLength={1024} value={password} onChange={event => setPassword(event.target.value)} disabled={submitting} /></label>
            <label className="grid gap-1"><span>{t('identity.resetConfirmPassword')}</span><input className={inputClass} type="password" autoComplete="new-password" required minLength={10} maxLength={1024} value={confirmation} onChange={event => setConfirmation(event.target.value)} disabled={submitting} /></label>
            {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
            <button className="rounded-lg bg-(--pickaroo-orange) px-4 py-2 font-medium text-black disabled:opacity-60" type="submit" disabled={submitting}>{submitting ? t('identity.resettingPassword') : t('identity.resetPassword')}</button>
          </form> : sent ? <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900" role="status">{t('identity.recoveryEmailSent')}</p>
            : <form className="grid gap-4" onSubmit={handleRequest} aria-busy={submitting}>
              <p className="text-sm text-(--pickaroo-muted)">{t('identity.recoveryDescription')}</p>
              <label className="grid gap-1"><span>{t('identity.email')}</span><input className={inputClass} type="email" autoComplete="email" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} disabled={submitting} /></label>
              {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
              <button className="rounded-lg bg-(--pickaroo-orange) px-4 py-2 font-medium text-black disabled:opacity-60" type="submit" disabled={submitting}>{submitting ? t('identity.sendingRecoveryLink') : t('identity.sendRecoveryLink')}</button>
            </form>}

        <Link className="mt-5 block text-center text-sm text-(--pickaroo-orange) hover:underline" to="/login">{t('identity.backToLogin')}</Link>
      </section>
    </main>
  )
}
