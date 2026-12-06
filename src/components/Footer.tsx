import { useTranslation } from 'react-i18next'

function Footer() {
  const { t } = useTranslation()
  return (
    <footer className="brand-footer">
      <img src="/pickaroo-wordmark.png" alt="Pickaroo" className="brand-footer-wordmark" width="120" height="30" />
      <span>· {t('footer.tagline')}</span>
      <span>{t('footer.slogan')}</span>
    </footer>
  )
}

export default Footer
