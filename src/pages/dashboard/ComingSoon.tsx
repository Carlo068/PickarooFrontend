import { useTranslation } from 'react-i18next'
import { useDocumentTitle } from '../../i18n/useDocumentTitle'

/** Placeholder for a dashboard screen that is not built yet; `screenId` is its menu item id. */
function ComingSoon({ screenId }: { screenId: string }) {
  const { t } = useTranslation()
  useDocumentTitle('meta.dashboardTitle')
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-2xl font-bold">{t(`menu.${screenId}`)}</h1>
      <p className="text-(--pickaroo-muted)">{t('dashboard.comingSoon')}</p>
    </div>
  )
}

export default ComingSoon
