import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

/** Sets the document title from a translation key; it follows the active language. */
export function useDocumentTitle(key: string) {
  const { t } = useTranslation()
  const title = t(key)
  useEffect(() => {
    document.title = title
  }, [title])
}
