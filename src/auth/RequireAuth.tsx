import { useTranslation } from 'react-i18next'
import { Navigate, useLocation } from 'react-router'
import type { ReactNode } from 'react'
import { hasDashboardAccess } from './access'
import NoDashboardAccess from './NoDashboardAccess'
import { useAuth } from './useAuth'
import { RowsSkeleton } from '../components/Skeleton'

/**
 * Guards the dashboard routes: loading screen, redirect to /login (keeping the page in `next`, except after explicit sign-out),
 * or the no-access page for users without dashboard permissions (customers).
 * A degraded session (permissions could not be loaded) is let through so the layout can warn about it.
 */
function RequireAuth({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const { status, access, unreachable, retry, explicitSignOut } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    if (unreachable) {
      return (
        <main className="grid min-h-screen place-items-center bg-canvas-softer p-4">
          <div className="state-box" role="alert">
            <h1 className="text-title-small font-bold text-text">{t('auth.unreachableTitle')}</h1>
            <p>{t('auth.unreachableText')}</p>
            <button className="btn-primary" type="button" onClick={retry}>{t('auth.retry')}</button>
          </div>
        </main>
      )
    }
    return (
      <div className="min-h-screen bg-canvas-softer">
        <RowsSkeleton className="page-container py-10" label={t('auth.loading')} />
      </div>
    )
  }
  if (status === 'signedOut') {
    if (explicitSignOut) return <Navigate to="/login" replace />
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  }
  if (!hasDashboardAccess(access) && !access?.degraded) return <NoDashboardAccess />
  return <>{children}</>
}

export default RequireAuth
