import { useTranslation } from 'react-i18next'
import { SUPPORTED_LANGUAGES, setLanguage } from '../i18n'

function LanguageSwitch() {
  const { t, i18n } = useTranslation()
  return (
    <div className="lang-switch" role="group" aria-label={t('language.label')}>
      {SUPPORTED_LANGUAGES.map((code) => (
        <button key={code} type="button" aria-pressed={i18n.language === code} onClick={() => void setLanguage(code)}>
          {t(`language.${code}`)}
        </button>
      ))}
    </div>
  )
}

export default LanguageSwitch
