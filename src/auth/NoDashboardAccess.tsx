import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useDocumentTitle } from '../i18n/useDocumentTitle'
import { useAuth } from './useAuth'

/** Shown to signed-in users who hold no dashboard permission (customers). */
function NoDashboardAccess() {
  const { t } = useTranslation()
  const { signOut } = useAuth()
  const [pending, setPending] = useState(false)
  useDocumentTitle('meta.noAccessTitle')

  return (
    <main className="grid min-h-screen place-items-center bg-canvas-softer p-4 text-center">
      <div className="flex flex-col items-center gap-3">
        <h1 className="text-display-promo font-bold">{t('auth.noAccessTitle')}</h1>
        <p className="text-body">{t('auth.noAccessText')}</p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
          <Link className="btn-primary" to="/">{t('dashboard.backToStore')}</Link>
          <button
            className="btn-secondary"
            type="button"
            disabled={pending}
            onClick={() => {
              setPending(true)
              void signOut()
            }}
          >
            {t('auth.signOut')}
          </button>
        </div>
      </div>
    </main>
  )
}

export default NoDashboardAccess
