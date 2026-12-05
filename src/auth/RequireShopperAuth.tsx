import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useLocation } from 'react-router'
import { useAuth } from './useAuth'

/** Protects customer account routes without requiring dashboard permissions. */
export default function RequireShopperAuth({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const { status, unreachable, retry, explicitSignOut } = useAuth()
  const location = useLocation()

  if (status === 'loading' && unreachable) {
    return <main className="mx-auto grid min-h-80 max-w-3xl place-items-center p-6"><div className="state-box" role="alert"><h1>{t('auth.unreachableTitle')}</h1><p>{t('auth.unreachableText')}</p><button className="btn-brand" type="button" onClick={retry}>{t('auth.retry')}</button></div></main>
  }
  if (status === 'loading') return <main className="grid min-h-80 place-items-center text-(--pickaroo-muted)" role="status">{t('auth.loading')}</main>
  if (status === 'signedOut') {
    if (explicitSignOut) return <Navigate to="/login" replace />
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  }
  return <>{children}</>
}
