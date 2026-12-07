import { useApolloClient } from '@apollo/client/react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import PickarooAuthBrand from '../components/PickarooAuthBrand'
import { RegisterCustomerMutation, ResendCustomerVerificationMutation } from '../graphql/operations'

const input = 'rounded-lg border border-(--pickaroo-border) bg-(--pickaroo-panel) px-3 py-2 outline-none focus:border-(--pickaroo-orange)'

export default function RegisterPage() {
  const { t } = useTranslation()
  const client = useApolloClient()
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [done, setDone] = useState(false)
  const [resent, setResent] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent) {
    event.preventDefault(); setError('')
    const password = form.password
    setForm(current => ({ ...current, password: '' }))
    try {
      await client.mutate({ mutation: RegisterCustomerMutation, variables: { input: { ...form, password } }, fetchPolicy: 'no-cache' })
      setDone(true)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Registration failed') }
  }
  return <main className="grid min-h-screen place-items-center bg-(--pickaroo-page) p-4">
    <form className="flex w-full max-w-sm flex-col gap-4 rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-6 shadow-sm" onSubmit={submit}>
      <PickarooAuthBrand />
      <h1 className="text-2xl font-semibold">{t('identity.registerTitle')}</h1>
      {done ? <><p role="status">{t('identity.registered')}</p>
        {resent && <p role="status">{t('identity.resendNotice')}</p>}
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button className="text-sm text-(--pickaroo-orange)" type="button" onClick={() => void client.mutate({ mutation: ResendCustomerVerificationMutation, variables: { email: form.email }, fetchPolicy: 'no-cache' }).then(() => setResent(true)).catch(cause => setError(cause instanceof Error ? cause.message : 'Could not resend'))}>{t('identity.resend')}</button>
      </> : <>
        {(['name', 'email', 'password'] as const).map(field => <div key={field} className="flex flex-col gap-1">
          <label className="flex flex-col gap-1"><span>{t(`identity.${field}`)}</span>
            <input className={input} type={field === 'password' ? 'password' : field === 'email' ? 'email' : 'text'} autoComplete={field === 'password' ? 'new-password' : field} value={form[field]} required minLength={field === 'password' ? 10 : undefined} maxLength={field === 'password' ? 1024 : undefined} onChange={e => setForm(current => ({ ...current, [field]: e.target.value }))} />
          </label>
          {field === 'password' && <small className="text-(--pickaroo-muted)">{t('identity.passwordHint')}</small>}
        </div>)}
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button className="rounded-lg bg-(--pickaroo-orange) px-4 py-2 font-bold" type="submit">{t('identity.register')}</button>
      </>}
      <Link className="text-center text-sm text-(--pickaroo-orange)" to="/login">{t('identity.backToLogin')}</Link>
    </form>
  </main>
}
