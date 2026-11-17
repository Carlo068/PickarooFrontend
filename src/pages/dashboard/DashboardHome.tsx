import { useTranslation } from 'react-i18next'
import { useDocumentTitle } from '../../i18n/useDocumentTitle'

function DashboardHome() {
  const { t } = useTranslation()
  useDocumentTitle('meta.dashboardTitle')
  return <p>{t('dashboard.underConstruction')}</p>
}

export default DashboardHome
