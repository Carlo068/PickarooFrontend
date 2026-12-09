import { useTranslation } from 'react-i18next'
import { focusMain } from './focusMain'

/** First stop of the keyboard on every page: past the header, to the content. */
export function SkipLink() {
  const { t } = useTranslation()
  return <button type="button" className="btn-secondary skip-link" onClick={() => focusMain()}>{t('common.skipToContent')}</button>
}
