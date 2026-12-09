import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useDocumentTitle } from '../../i18n/useDocumentTitle'

/** Placeholder for a dashboard screen that is not built yet; `screenId` is its menu item id. */
function ComingSoon({ screenId }: { screenId: string }) {
  const { t } = useTranslation()
  useDocumentTitle('meta.dashboardTitle')
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-canvas-soft bg-canvas p-6 md:p-8">
      <h1 className="text-title-card font-bold md:text-display-promo">{t(`menu.${screenId}`)}</h1>
      <span className="badge badge-warning">{t('dashboard.comingSoon')}</span>
      <p className="text-body">{t('dashboard.comingSoonText')}</p>
      <Link className="btn-secondary mt-2 w-fit" to="/app">{t('dashboard.backToDashboard')}</Link>
    </div>
  )
}

export default ComingSoon
