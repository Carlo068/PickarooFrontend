const LOCALES: Record<string, string> = { es: 'es-MX', en: 'en-US' }

/** Prices are MXN floats; the number style follows the active language. */
export function formatMoney(amount: number, language: string): string {
  const locale = LOCALES[language.split('-')[0]] ?? language
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'MXN' }).format(amount)
}
