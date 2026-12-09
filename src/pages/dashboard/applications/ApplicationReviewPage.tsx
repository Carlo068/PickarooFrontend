import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { useDocumentTitle } from '../../../i18n/useDocumentTitle'
import ApplicationDetail from './ApplicationDetail'
import ApplicationList from './ApplicationList'

/** Store application review (`/app/admin/solicitudes/:id?`): the queue, or one application when an id is given. */
function ApplicationReviewPage() {
  const { t } = useTranslation()
  const { id } = useParams()
  useDocumentTitle('menu.solicitudes-tiendas')
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-(--pickaroo-coral)">{t('applicationReview.kicker')}</p>
        <h1 className="mt-1 text-2xl font-bold">{t('menu.solicitudes-tiendas')}</h1>
        <p className="mt-2 max-w-3xl text-sm text-(--pickaroo-muted)">{t('applicationReview.description')}</p>
      </header>
      {id ? <ApplicationDetail key={id} id={id} /> : <ApplicationList />}
    </div>
  )
}

export default ApplicationReviewPage
