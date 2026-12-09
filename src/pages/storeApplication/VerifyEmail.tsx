import { useApolloClient } from '@apollo/client/react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { CopyErrorDetails } from '../../components/ErrorNotice'
import { FieldError } from '../../forms/FieldError'
import { validatesOnBlur } from '../../forms/blur'
import { hasErrorCode } from '../../graphql/errors'
import { RESEND_COOLDOWN_SECONDS } from '../../storeApplication/catalogs'
import { applicationErrorMessage } from '../../storeApplication/errors'
import { StartStoreApplicationMutation, VerifyStoreApplicationEmailMutation } from '../../storeApplication/operations'
import { isEmail } from '../../storeApplication/validation'
import { buttonClass, inputClass, primaryButtonClass } from './fieldContext'

/** Step 0: the applicant's email, then the 6-digit code sent to it. Calls `onVerified` with the draft token. */
export default function VerifyEmail({ onVerified, notice }: { onVerified: (token: string) => void; notice?: string | null }) {
  const { t } = useTranslation()
  const client = useApolloClient()
  const [phase, setPhase] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [apiError, setApiError] = useState<{ text: string; cause: unknown; operation: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const [resent, setResent] = useState(false)
  const emailRef = useRef<HTMLInputElement>(null)
  const codeRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setTimeout(() => setCooldown(current => current - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  useEffect(() => {
    if (phase === 'code') codeRef.current?.focus()
  }, [phase])

  async function sendCode() {
    setApiError(null)
    setBusy(true)
    try {
      await client.mutate({ mutation: StartStoreApplicationMutation, variables: { email: email.trim() }, fetchPolicy: 'no-cache' })
      setCooldown(RESEND_COOLDOWN_SECONDS)
      return true
    } catch (cause) {
      setApiError({ text: applicationErrorMessage(cause), cause, operation: 'StartStoreApplication' })
      return false
    } finally {
      setBusy(false)
    }
  }

  async function submitEmail(event: FormEvent) {
    event.preventDefault()
    if (!isEmail(email)) { setFieldError('storeApplication.rules.INVALID_EMAIL'); emailRef.current?.focus(); return }
    setFieldError(null)
    if (await sendCode()) { setResent(false); setPhase('code') }
  }

  async function resend() {
    if (cooldown > 0 || busy) return
    if (await sendCode()) setResent(true)
  }

  async function submitCode(event: FormEvent) {
    event.preventDefault()
    const clean = code.replace(/\s+/g, '')
    if (!/^\d{6}$/.test(clean)) { setFieldError('storeApplication.verify.codeFormat'); codeRef.current?.focus(); return }
    setFieldError(null)
    setApiError(null)
    setBusy(true)
    try {
      const result = await client.mutate({ mutation: VerifyStoreApplicationEmailMutation, variables: { email: email.trim(), code: clean }, fetchPolicy: 'no-cache' })
      const token = result.data?.verifyStoreApplicationEmail.token
      if (token) onVerified(token)
      else setApiError({ text: t('errors.UNKNOWN'), cause: undefined, operation: 'VerifyStoreApplicationEmail' })
    } catch (cause) {
      setApiError({ text: applicationErrorMessage(cause), cause, operation: 'VerifyStoreApplicationEmail' })
      // An expired code needs a new one: let the applicant ask for it right away.
      if (hasErrorCode(cause, 'VERIFICATION_CODE_EXPIRED')) setCooldown(0)
      setCode('')
      codeRef.current?.focus()
    } finally {
      setBusy(false)
    }
  }

  const fieldErrorId = 'sa-verify-error'
  if (phase === 'email') return <form className="flex flex-col gap-4" onSubmit={submitEmail} noValidate aria-busy={busy}>
    {notice && <p role="status" className="notice bg-canvas-softer">{notice}</p>}
    <p className="text-sm text-body">{t('storeApplication.verify.why')}</p>
    <div className="flex flex-col gap-2">
      <label className="text-sm font-medium" htmlFor="sa-email">{t('storeApplication.verify.email')}</label>
      <input ref={emailRef} id="sa-email" className={inputClass} type="email" inputMode="email" autoComplete="email" value={email}
        aria-invalid={fieldError ? true : undefined} aria-describedby={fieldError ? fieldErrorId : undefined}
        onBlur={e => { if (!busy && validatesOnBlur(e) && !isEmail(email)) setFieldError('storeApplication.rules.INVALID_EMAIL') }}
        onChange={e => { setEmail(e.target.value); setFieldError(null) }} />
      {fieldError && <FieldError id={fieldErrorId}>{t(fieldError)}</FieldError>}
    </div>
    {apiError && <div className="notice notice-negative"><p role="alert">{apiError.text}</p><CopyErrorDetails error={apiError.cause} operation={apiError.operation} /></div>}
    <button type="submit" className={primaryButtonClass} disabled={busy}>{t(busy ? 'storeApplication.verify.sending' : 'storeApplication.verify.sendCode')}</button>
    <p className="text-sm text-body">{t('storeApplication.verify.resumeHint')}</p>
  </form>

  return <form className="flex flex-col gap-4" onSubmit={submitCode} noValidate aria-busy={busy}>
    <p role="status">{t(resent ? 'storeApplication.verify.codeResent' : 'storeApplication.verify.codeSent', { email: email.trim() })}</p>
    <div className="flex flex-col gap-2">
      <label className="text-sm font-medium" htmlFor="sa-code">{t('storeApplication.verify.code')}</label>
      <input ref={codeRef} id="sa-code" className={inputClass} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
        aria-invalid={fieldError ? true : undefined} aria-describedby={['sa-code-hint', fieldError ? fieldErrorId : null].filter(Boolean).join(' ')}
        onBlur={e => { if (!busy && validatesOnBlur(e) && !/^\d{6}$/.test(code)) setFieldError('storeApplication.verify.codeFormat') }}
        onChange={e => { setCode(e.target.value.replace(/[^\d]/g, '')); setFieldError(null) }} />
      <p id="sa-code-hint" className="text-sm text-body">{t('storeApplication.verify.codeHint')}</p>
      {fieldError && <FieldError id={fieldErrorId}>{t(fieldError)}</FieldError>}
    </div>
    {apiError && <div className="notice notice-negative"><p role="alert">{apiError.text}</p><CopyErrorDetails error={apiError.cause} operation={apiError.operation} /></div>}
    <button type="submit" className={primaryButtonClass} disabled={busy}>{t(busy ? 'storeApplication.verify.verifying' : 'storeApplication.verify.verify')}</button>
    <div className="flex flex-wrap gap-3">
      <button type="button" className={buttonClass} disabled={cooldown > 0 || busy} onClick={() => void resend()}>
        {cooldown > 0 ? t('storeApplication.verify.resendIn', { count: cooldown }) : t('storeApplication.verify.resend')}
      </button>
      <button type="button" className={buttonClass} onClick={() => { setPhase('email'); setCode(''); setApiError(null); setFieldError(null) }}>{t('storeApplication.verify.changeEmail')}</button>
    </div>
  </form>
}
