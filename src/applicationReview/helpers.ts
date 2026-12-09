import type { TFunction } from 'i18next'
import { errorExtensions, errorMessage } from '../graphql/errors'
import { localeOf } from '../format'

/** Date and time in the active language; empty for a missing value. */
export function formatDateTime(value: string | null | undefined, language: string): string {
  if (!value) return ''
  return new Intl.DateTimeFormat(localeOf(language), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

/** A plain `YYYY-MM-DD` date, shown without a time zone shift. */
export function formatDay(value: string | null | undefined, language: string): string {
  if (!value) return ''
  const [year, month, day] = value.split('-').map(Number)
  if (!year || !month || !day) return value
  return new Intl.DateTimeFormat(localeOf(language), { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, day)))
}

/** The name a queue row or a title shows: the trade name, then the legal name, then the applicant's email. */
export function applicationName(item: { tradeName?: string | null; legalName?: string | null; applicantEmail: string }): string {
  return item.tradeName || item.legalName || item.applicantEmail
}

/**
 * Text for an error of a review operation, by `extensions.code`. An email conflict while approving says which
 * account clashed (`extensions.field`: `legalRepresentative.email` or `employees[i].email`).
 */
export function reviewErrorMessage(error: unknown, t: TFunction): string {
  const base = errorMessage(error)
  const [first] = errorExtensions(error)
  if (first?.code !== 'EMAIL_ALREADY_REGISTERED' || typeof first.field !== 'string') return base
  const employee = /^employees\[(\d+)\]\.email$/.exec(first.field)
  if (employee) return t('applicationReview.errors.emailEmployee', { number: Number(employee[1]) + 1 })
  if (first.field === 'legalRepresentative.email') return t('applicationReview.errors.emailRepresentative')
  return base
}

/** True when the API says the application is no longer in the state the screen assumed. */
export function isStaleError(error: unknown): boolean {
  return errorExtensions(error).some(extensions => extensions.code === 'APPLICATION_INVALID_TRANSITION' || extensions.code === 'APPLICATION_NOT_FOUND')
}
