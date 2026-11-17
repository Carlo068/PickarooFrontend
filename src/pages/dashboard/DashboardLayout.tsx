import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Outlet } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import LanguageSwitch from '../../components/LanguageSwitch'

/** Shell for everything under /app (RequireAuth wraps it in App.tsx). The sidebar arrives in PIC-87. */
function DashboardLayout() {
  const { t } = useTranslation()
  const { user, access, signOut } = useAuth()
  const [signingOut, setSigningOut] = useState(false)
  // Roles are translated by key; a role the dashboard does not know yet (OWNER) is shown raw.
  const role = access?.role ?? user?.role

  return (
    <div className="min-h-screen bg-(--pickaroo-page) text-(--pickaroo-onyx)">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-(--pickaroo-border) bg-(--pickaroo-panel) px-4 py-3">
        <span className="font-bold">{t('dashboard.title')}</span>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          {user && (
            <span className="min-w-0 truncate text-sm">
              <span className="font-semibold">{user.name}</span>
              {role && <span className="ml-2 text-(--pickaroo-muted)">{t(`roles.${role}`, { defaultValue: role })}</span>}
            </span>
          )}
          <Link className="text-sm whitespace-nowrap text-(--pickaroo-muted) hover:text-(--pickaroo-orange)" to="/">{t('dashboard.backToStore')}</Link>
          <LanguageSwitch />
          <button
            className="text-sm whitespace-nowrap text-(--pickaroo-muted) hover:text-(--pickaroo-orange) disabled:opacity-60"
            type="button"
            disabled={signingOut}
            onClick={() => {
              setSigningOut(true)
              void signOut()
            }}
          >
            {t('auth.signOut')}
          </button>
        </div>
      </header>
      {access?.degraded && (
        <div className="border-b border-(--pickaroo-amber) bg-amber-50 px-4 py-2 text-sm" role="alert">
          {t('auth.degradedWarning')}
        </div>
      )}
      <main className="p-6"><Outlet /></main>
    </div>
  )
}

export default DashboardLayout
