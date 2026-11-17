import { useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import LanguageSwitch from '../components/LanguageSwitch'
import { useDocumentTitle } from '../i18n/useDocumentTitle'

const inputClass =
  'rounded-lg border border-(--pickaroo-border) bg-(--pickaroo-panel) px-3 py-2 text-(--pickaroo-onyx) outline-none focus:border-(--pickaroo-orange) focus:ring-2 focus:ring-(--pickaroo-orange)/30'

export function LoginPage() {
  const { t } = useTranslation()
  useDocumentTitle('meta.loginTitle')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // Not wired yet: authentication arrives with PIC-86. Never log credentials here.
  }

  return (
    <div className="grid min-h-screen place-items-center bg-(--pickaroo-page) p-4">
      <form className="flex w-full max-w-sm flex-col gap-4 rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-6 shadow-sm" onSubmit={handleSubmit}>
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">{t('login.title')}</h1>
          <LanguageSwitch />
        </div>

        <label className="flex flex-col gap-1">
          <span>{t('login.email')}</span>
          <input className={inputClass} type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </label>

        <label className="flex flex-col gap-1">
          <span>{t('login.password')}</span>
          <input className={inputClass} type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        </label>

        <button className="rounded-lg bg-(--pickaroo-orange) px-4 py-2 font-bold text-black hover:bg-(--pickaroo-coral) hover:text-white" type="submit">
          {t('login.submit')}
        </button>

        <Link className="text-center text-sm text-(--pickaroo-muted) hover:text-(--pickaroo-orange)" to="/">{t('login.backToStore')}</Link>
      </form>
    </div>
  )
}

export default LoginPage
