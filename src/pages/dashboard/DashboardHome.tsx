import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { allowedScreens, screenRoute } from '../../dashboard/screens'
import { useDocumentTitle } from '../../i18n/useDocumentTitle'

function DashboardHome() {
  const { t } = useTranslation()
  const { user, access } = useAuth()
  useDocumentTitle('meta.dashboardTitle')
  const screens = allowedScreens(access?.permissions ?? [])
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-title-card font-bold md:text-display-section">{t('dashboard.welcome', { name: user?.name ?? '' })}</h1>
        <p className="mt-2 text-lead text-body">{t('dashboard.welcomeText')}</p>
      </div>
      {screens.length === 0 ? (
        <p className="text-body">{t('dashboard.noScreens')}</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {screens.map((screen) => (
            <li key={screen.id}>
              <Link
                className="flex h-full flex-col gap-2 rounded-2xl border border-canvas-soft bg-canvas p-5 transition-shadow hover:shadow-l1 md:p-6"
                to={screenRoute(screen)}
              >
                <span className="text-title-small font-bold">{t(`menu.${screen.id}`)}</span>
                <span className={`badge ${screen.implemented ? 'badge-positive' : 'badge-warning'}`}>
                  {t(screen.implemented ? 'dashboard.available' : 'dashboard.comingSoon')}
                </span>
                <span className="text-sm text-body">{t(`dashboard.screens.${screen.id}`)}</span>
                <span className="mt-auto inline-flex items-center gap-1 pt-3 text-sm font-medium underline underline-offset-4">{t(screen.implemented ? 'dashboard.open' : 'dashboard.preview')}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default DashboardHome
