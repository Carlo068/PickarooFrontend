import { useTranslation } from 'react-i18next'
import { Link, Outlet } from 'react-router'
import RequireAuth from '../../auth/RequireAuth'
import LanguageSwitch from '../../components/LanguageSwitch'

/** Shell for everything under /app. Navigation and screens arrive in later tasks. */
function DashboardLayout() {
  const { t } = useTranslation()
  return (
    <RequireAuth>
      <div className="min-h-screen bg-(--pickaroo-page) text-(--pickaroo-onyx)">
        <header className="flex items-center justify-between gap-4 border-b border-(--pickaroo-border) bg-(--pickaroo-panel) px-4 py-3">
          <span className="font-bold">{t('dashboard.title')}</span>
          <div className="flex items-center gap-3">
            <Link className="text-sm text-(--pickaroo-muted) hover:text-(--pickaroo-orange)" to="/">{t('dashboard.backToStore')}</Link>
            <LanguageSwitch />
          </div>
        </header>
        <main className="p-6"><Outlet /></main>
      </div>
    </RequireAuth>
  )
}

export default DashboardLayout
