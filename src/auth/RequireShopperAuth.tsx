import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useLocation } from 'react-router'
import { RowsSkeleton } from '../components/Skeleton'
import { useAuth } from './useAuth'

/** Protects customer account routes without requiring dashboard permissions. */
export default function RequireShopperAuth({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const { status, unreachable, retry, explicitSignOut } = useAuth()
  const location = useLocation()

  if (status === 'loading' && unreachable) {
    return <main className="mx-auto grid min-h-80 max-w-3xl place-items-center p-6"><div className="state-box" role="alert"><h1 className="text-title-small font-bold text-text">{t('auth.unreachableTitle')}</h1><p>{t('auth.unreachableText')}</p><button className="btn-primary" type="button" onClick={retry}>{t('auth.retry')}</button></div></main>
  }
  if (status === 'loading') return <main className="page-container min-h-80 py-10"><RowsSkeleton label={t('auth.loading')} /></main>
  if (status === 'signedOut') {
    if (explicitSignOut) return <Navigate to="/login" replace />
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  }
  return <>{children}</>
}
