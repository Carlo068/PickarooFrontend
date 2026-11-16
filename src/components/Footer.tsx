import { useTranslation } from 'react-i18next'

function Footer() {
  const { t } = useTranslation()
  return (
    <footer className="brand-footer">
      <span><b>pickaroo</b> · {t('footer.tagline')}</span>
      <span>{t('footer.slogan')}</span>
    </footer>
  )
}

export default Footer
