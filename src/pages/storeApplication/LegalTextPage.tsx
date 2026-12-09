import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { useDocumentTitle } from '../../i18n/useDocumentTitle'
import { CONSENTS } from '../../storeApplication/catalogs'
import NotFoundPage from '../NotFoundPage'
import StoreApplicationShell from './Shell'

/** /legal/<kind>: placeholder until the legal texts arrive (PIC-150). */
export default function LegalTextPage() {
  const { t } = useTranslation()
  const { kind } = useParams()
  const consent = CONSENTS.find(entry => entry.slug === kind)
  useDocumentTitle(consent ? 'meta.legalTitle' : 'meta.notFoundTitle', consent ? { document: t(`storeApplication.legal.${consent.field}`) } : undefined)
  if (!consent) return <NotFoundPage />
  return <StoreApplicationShell title={t(`storeApplication.legal.${consent.field}`)}>
    <p className="max-w-[70ch]">{t('storeApplication.legal.inReview')}</p>
  </StoreApplicationShell>
}
