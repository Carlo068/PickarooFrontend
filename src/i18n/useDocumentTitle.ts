import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

/** Sets the document title from a translation key (with optional text values); it follows the active language. */
export function useDocumentTitle(key: string, values?: Record<string, string>) {
  const { t } = useTranslation()
  const title = values ? t(key, values) : t(key)
  useEffect(() => {
    document.title = title
  }, [title])
}
