import { useApolloClient } from '@apollo/client/react'
import { useEffect, useState } from 'react'
import type { ChangeEvent, FocusEvent, FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import LanguageSwitch from '../components/LanguageSwitch'
import AuthShell from '../components/AuthShell'
import { validatesOnBlur } from '../forms/blur'
import { TextField } from '../forms/TextField'
import { useDocumentTitle } from '../i18n/useDocumentTitle'
import { RequestPasswordRecoveryMutation, ResetPasswordMutation } from '../graphql/operations'

type Field = 'email' | 'password' | 'confirm'
const PASSWORD_MIN = 10
const PASSWORD_MAX = 1024

function validate(form: Record<Field, string>): Partial<Record<Field, string>> {
  return {
    email: !form.email.trim() ? 'login.emailRequired' : /^\S+@\S+$/.test(form.email.trim()) ? undefined : 'errors.INVALID_EMAIL',
    password: form.password.length < PASSWORD_MIN ? 'identity.passwordMinimum' : form.password.length > PASSWORD_MAX ? 'identity.passwordMaximum' : undefined,
    confirm: form.confirm === form.password ? undefined : 'identity.passwordMismatch',
  }
}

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
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<Field, string>>>({})
  const hasToken = token.length > 0
  const isResetRoute = location.pathname === '/reset-password'

  useDocumentTitle(hasToken ? 'identity.resetTitle' : 'identity.recoveryTitle')

  useEffect(() => {
    // The API sends the bearer token in the URL fragment. Remove it before any user interaction;
    // keep it in component memory only and never persist or log it.
    if (window.location.hash) window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
  }, [])

  /** Marks what is wrong in these fields and goes to the first one; false when nothing is. */
  function findErrors(fields: Field[]): boolean {
    const all = validate({ email, password, confirm: confirmation })
    setFieldErrors(Object.fromEntries(fields.map(field => [field, all[field]])))
    const first = fields.find(field => all[field])
    if (first) document.getElementById(`recovery-${first}`)?.focus()
    return !!first
  }

  /** The behaviour of a field: checked when it is left, clean again as soon as it is edited. */
  const field = (name: Field, set: (value: string) => void) => ({
    id: `recovery-${name}`,
    disabled: submitting,
    error: fieldErrors[name] && t(fieldErrors[name]),
    onBlur: (event: FocusEvent) => {
      if (!submitting && validatesOnBlur(event)) setFieldErrors(current => ({ ...current, [name]: validate({ email, password, confirm: confirmation })[name] }))
    },
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      set(event.target.value)
      setFieldErrors(current => ({ ...current, [name]: undefined }))
    },
  })

  async function handleRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (findErrors(['email'])) return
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
    if (findErrors(['password', 'confirm'])) return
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
    <AuthShell>
      <section className="w-full min-w-0 max-w-sm">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-title-card font-bold md:text-display-promo">{hasToken ? t('identity.resetTitle') : t('identity.recoveryTitle')}</h1>
          <LanguageSwitch />
        </div>

        {completed ? <p className="notice notice-positive" role="status">{t('identity.passwordResetComplete')}</p>
          : isResetRoute && !hasToken ? <div className="grid gap-6">
            <p className="notice notice-warning" role="alert">{error ?? t('identity.recoveryInvalidLink')}</p>
            <Link className="btn-primary btn-lg" to="/password-recovery" onClick={() => setError(null)}>{t('identity.requestNewLink')}</Link>
          </div>
          : hasToken ? <form className="grid gap-4" onSubmit={handleReset} noValidate aria-busy={submitting}>
            <TextField label={t('identity.resetNewPassword')} type="password" autoComplete="new-password" value={password} {...field('password', setPassword)} />
            <TextField label={t('identity.resetConfirmPassword')} type="password" autoComplete="new-password" value={confirmation} {...field('confirm', setConfirmation)} />
            {error && <p className="notice notice-negative" role="alert">{error}</p>}
            <button className="btn-primary btn-lg" type="submit" disabled={submitting}>{submitting ? t('identity.resettingPassword') : t('identity.resetPassword')}</button>
          </form> : sent ? <p className="notice notice-positive" role="status">{t('identity.recoveryEmailSent')}</p>
            : <form className="grid gap-4" onSubmit={handleRequest} noValidate aria-busy={submitting}>
              <p className="text-body">{t('identity.recoveryDescription')}</p>
              <TextField label={t('identity.email')} type="email" autoComplete="email" value={email} {...field('email', setEmail)} />
              {error && <p className="notice notice-negative" role="alert">{error}</p>}
              <button className="btn-primary btn-lg" type="submit" disabled={submitting}>{submitting ? t('identity.sendingRecoveryLink') : t('identity.sendRecoveryLink')}</button>
            </form>}

        <Link className="btn-text mx-auto mt-6 flex w-fit" to="/login">{t('identity.backToLogin')}</Link>
      </section>
    </AuthShell>
  )
}
