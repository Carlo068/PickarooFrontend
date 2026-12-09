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
        <h1 className="text-2xl font-semibold">{t('dashboard.welcome', { name: user?.name ?? '' })}</h1>
        <p className="text-(--pickaroo-muted)">{t('dashboard.welcomeText')}</p>
      </div>
      {screens.length === 0 ? (
        <p className="text-(--pickaroo-muted)">{t('dashboard.noScreens')}</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {screens.map((screen) => (
            <li key={screen.id}>
              <Link
                className="flex h-full flex-col gap-1 rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4 shadow-sm hover:border-(--pickaroo-orange)"
                to={screenRoute(screen)}
              >
                <span className="font-medium">{t(`menu.${screen.id}`)}</span>
                <span className={`w-fit rounded-full px-2 py-1 text-xs font-medium ${screen.implemented ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>
                  {t(screen.implemented ? 'dashboard.available' : 'dashboard.comingSoon')}
                </span>
                <span className="text-sm text-(--pickaroo-muted)">{t(`dashboard.screens.${screen.id}`)}</span>
                <span className="mt-auto pt-2 text-sm font-medium text-(--pickaroo-coral)">{t(screen.implemented ? 'dashboard.open' : 'dashboard.preview')}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default DashboardHome
