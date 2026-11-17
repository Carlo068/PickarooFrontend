const LOCALES: Record<string, string> = { es: 'es-MX', en: 'en-US' }

/** Prices are MXN floats; the number style follows the active language. */
export function formatMoney(amount: number, language: string): string {
  const locale = localeOf(language)
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'MXN' }).format(amount)
}

export function localeOf(language: string): string {
  return LOCALES[language.split('-')[0]] ?? language
}

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
  ['second', 1],
]

/**
 * "hace 5 minutos" / "5 minutes ago": the largest unit that fits. `now` is a parameter so it stays testable.
 * A time ahead of `now` (a `now` sampled just before the event, or a server clock a little ahead) reads "ahora" / "now",
 * never "dentro de 10 segundos" / "in 10 seconds".
 */
export function formatRelativeTime(iso: string, now: number, language: string): string {
  const seconds = Math.min(0, Math.round((new Date(iso).getTime() - now) / 1000))
  const [unit, size] = RELATIVE_UNITS.find(([, size]) => Math.abs(seconds) >= size) ?? ['second', 1]
  return new Intl.RelativeTimeFormat(localeOf(language), { numeric: 'auto' }).format(Math.trunc(seconds / size), unit)
}

/** Exact local date and time. */
export function formatDateTime(iso: string, language: string): string {
  return new Intl.DateTimeFormat(localeOf(language), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
}
