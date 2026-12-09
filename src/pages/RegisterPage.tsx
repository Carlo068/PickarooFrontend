import { useApolloClient } from '@apollo/client/react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import LanguageSwitch from '../components/LanguageSwitch'
import PickarooAuthBrand from '../components/PickarooAuthBrand'
import { errorMessage } from '../graphql/errors'
import { RegisterCustomerMutation, ResendCustomerVerificationMutation } from '../graphql/operations'
import { useDocumentTitle } from '../i18n/useDocumentTitle'

const input = 'rounded-lg border border-(--pickaroo-border) bg-(--pickaroo-panel) px-3 py-2 outline-none focus:border-(--pickaroo-orange) aria-invalid:border-red-700'
const PASSWORD_MIN = 10
const PASSWORD_MAX = 1024
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type Field = 'name' | 'email' | 'password' | 'confirm'
type FieldErrors = Partial<Record<Field, string>>
const ORDER: Field[] = ['name', 'email', 'password', 'confirm']

function validate(form: Record<Field, string>): FieldErrors {
  const errors: FieldErrors = {}
  if (form.name.trim().length < 2) errors.name = 'errors.INVALID_NAME'
  if (!EMAIL_PATTERN.test(form.email.trim())) errors.email = 'errors.INVALID_EMAIL'
  if (form.password.length < PASSWORD_MIN) errors.password = 'identity.passwordMinimum'
  else if (form.password.length > PASSWORD_MAX) errors.password = 'identity.passwordMaximum'
  if (form.confirm !== form.password) errors.confirm = 'identity.passwordMismatch'
  return errors
}

export default function RegisterPage() {
  const { t } = useTranslation()
  useDocumentTitle('meta.registerTitle')
  const client = useApolloClient()
  const [form, setForm] = useState<Record<Field, string>>({ name: '', email: '', password: '', confirm: '' })
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [showPassword, setShowPassword] = useState(false)
  const [done, setDone] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [resend, setResend] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [apiError, setApiError] = useState<{ cause: unknown } | null>(null)
  const refs = useRef<Partial<Record<Field, HTMLInputElement | null>>>({})
  const successRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (done) successRef.current?.focus()
  }, [done])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setApiError(null)
    const errors = validate(form)
    setFieldErrors(errors)
    const firstInvalid = ORDER.find(field => errors[field])
    if (firstInvalid) { refs.current[firstInvalid]?.focus(); return }
    const password = form.password
    setSubmitting(true)
    setForm(current => ({ ...current, password: '', confirm: '' }))
    try {
      await client.mutate({ mutation: RegisterCustomerMutation, variables: { input: { name: form.name.trim(), email: form.email.trim(), password } }, fetchPolicy: 'no-cache' })
      setDone(true)
    } catch (cause) { setApiError({ cause }); refs.current.password?.focus() }
    setSubmitting(false)
  }

  async function resendVerification() {
    if (resend === 'sending') return
    setApiError(null); setResend('sending')
    try {
      await client.mutate({ mutation: ResendCustomerVerificationMutation, variables: { email: form.email.trim() }, fetchPolicy: 'no-cache' })
      setResend('sent')
    } catch (cause) { setApiError({ cause }); setResend('idle') }
  }

  // A flex (not grid) page and a min-w-0 card: the inputs' intrinsic width never pushes the card past a 375 px screen.
  const card = 'flex w-full min-w-0 max-w-sm flex-col gap-4 rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-6 shadow-sm'
  const header = <>
    <PickarooAuthBrand />
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h1 className="text-2xl font-semibold">{t(done ? 'identity.checkEmailTitle' : 'identity.registerTitle')}</h1>
      <LanguageSwitch />
    </div>
  </>
  const backToLogin = <Link className="text-center text-sm text-(--pickaroo-orange)" to="/login">{t('identity.backToLogin')}</Link>

  if (done) return <main className="flex min-h-screen items-center justify-center bg-(--pickaroo-page) p-4">
    <div className={card}>
      {header}
      <div ref={successRef} tabIndex={-1} role="status" className="flex flex-col gap-2 outline-none">
        <p>{t('identity.registered')}</p>
        <p className="text-sm text-(--pickaroo-muted)">{t('identity.checkEmailSpam')}</p>
        {resend === 'sent' && <p>{t('identity.resendNotice')}</p>}
      </div>
      {apiError && <p role="alert" className="text-red-700">{errorMessage(apiError.cause)}</p>}
      <button className="text-sm text-(--pickaroo-orange)" type="button" disabled={resend === 'sending'} onClick={() => void resendVerification()}>{t(resend === 'sending' ? 'identity.resendingVerification' : 'identity.resend')}</button>
      {backToLogin}
    </div>
  </main>

  const passwordType = showPassword ? 'text' : 'password'
  return <main className="flex min-h-screen items-center justify-center bg-(--pickaroo-page) p-4">
    <form className={card} onSubmit={submit} noValidate aria-busy={submitting}>
      {header}
      {ORDER.map(field => {
        const isPassword = field === 'password' || field === 'confirm'
        const error = fieldErrors[field]
        const errorId = `register-${field}-error`
        const describedBy = [field === 'password' ? 'register-password-hint' : null, error ? errorId : null].filter(Boolean).join(' ') || undefined
        const label = t(field === 'confirm' ? 'identity.confirmPassword' : `identity.${field}`)
        return <div key={field} className="flex flex-col gap-1">
          <label className="flex flex-col gap-1" htmlFor={`register-${field}`}><span>{label}</span></label>
          <div className="flex gap-2">
            <input id={`register-${field}`} ref={node => { refs.current[field] = node }} className={`${input} w-full min-w-0 flex-1`} type={isPassword ? passwordType : field === 'email' ? 'email' : 'text'}
              autoComplete={field === 'password' || field === 'confirm' ? 'new-password' : field} value={form[field]} aria-invalid={error ? true : undefined} aria-describedby={describedBy}
              onChange={e => { setForm(current => ({ ...current, [field]: e.target.value })); setFieldErrors(current => ({ ...current, [field]: undefined })) }} />
            {field === 'password' && <button type="button" className="shrink-0 rounded-lg border border-(--pickaroo-border) px-3 text-sm" aria-pressed={showPassword} aria-controls="register-password register-confirm" onClick={() => setShowPassword(current => !current)}>{t('identity.showPassword')}</button>}
          </div>
          {field === 'password' && <small id="register-password-hint" className="text-(--pickaroo-muted)">{t('identity.passwordHint')}</small>}
          {error && <small id={errorId} className="text-red-700">{t(error, { minLength: PASSWORD_MIN, maxLength: PASSWORD_MAX })}</small>}
        </div>
      })}
      {apiError && <p role="alert" className="text-red-700">{errorMessage(apiError.cause)}</p>}
      <button className="rounded-lg bg-(--pickaroo-orange) px-4 py-2 font-medium disabled:opacity-60" type="submit" disabled={submitting}>{t('identity.register')}</button>
      {backToLogin}
      <Link className="text-center text-sm text-(--pickaroo-orange)" to="/registrar-tienda">{t('identity.registerStore')}</Link>
    </form>
  </main>
}
