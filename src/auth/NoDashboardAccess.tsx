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
    <div className="grid min-h-screen place-items-center bg-(--pickaroo-page) p-4 text-center">
      <div className="flex flex-col items-center gap-3">
        <h1 className="text-3xl font-semibold">{t('auth.noAccessTitle')}</h1>
        <p className="text-(--pickaroo-muted)">{t('auth.noAccessText')}</p>
        <div className="flex items-center gap-3">
          <Link className="btn-brand" to="/">{t('dashboard.backToStore')}</Link>
          <button
            className="btn-brand"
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
    </div>
  )
}

export default NoDashboardAccess
