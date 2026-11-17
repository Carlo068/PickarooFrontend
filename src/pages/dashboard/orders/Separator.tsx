import { useTranslation } from 'react-i18next'

/** A decorative dot between inline facts; screen readers skip it. */
function Separator() {
  const { t } = useTranslation()
  return <span aria-hidden="true" className="mx-1">{t('orders.separator')}</span>
}

export default Separator
