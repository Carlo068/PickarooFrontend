import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useDocumentTitle } from '../i18n/useDocumentTitle'

function NotFoundPage() {
  const { t } = useTranslation()
  useDocumentTitle('meta.notFoundTitle')
  return (
    <div className="grid min-h-screen place-items-center bg-(--pickaroo-page) p-4 text-center">
      <div className="flex flex-col items-center gap-3">
        <img src="/pickaroo-wordmark.png" alt="Pickaroo" width="240" height="60" className="mb-4 h-auto max-w-full" />
        <h1 className="text-3xl font-semibold">{t('notFound.title')}</h1>
        <p className="text-(--pickaroo-muted)">{t('notFound.text')}</p>
        <Link className="btn-brand" to="/">{t('notFound.back')}</Link>
      </div>
    </div>
  )
}

export default NotFoundPage
