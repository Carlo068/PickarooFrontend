import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useDocumentTitle } from '../../i18n/useDocumentTitle'

/** Placeholder for a dashboard screen that is not built yet; `screenId` is its menu item id. */
function ComingSoon({ screenId }: { screenId: string }) {
  const { t } = useTranslation()
  useDocumentTitle('meta.dashboardTitle')
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-2xl font-bold">{t(`menu.${screenId}`)}</h1>
      <span className="w-fit rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">{t('dashboard.comingSoon')}</span>
      <p className="text-(--pickaroo-muted)">{t('dashboard.comingSoonText')}</p>
      <Link className="mt-2 w-fit text-sm font-semibold text-(--pickaroo-coral) hover:underline" to="/app">{t('dashboard.backToDashboard')}</Link>
    </div>
  )
}

export default ComingSoon
