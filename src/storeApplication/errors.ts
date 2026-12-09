import i18n from '../i18n'
import { errorExtensions, errorMessage } from '../graphql/errors'
import { UploadError } from './uploads'
import type { FieldError, FieldErrors } from './validation'

/** DOM id of the input for a field path (`branches[1].address.postalCode` → `sa-branches-1-address-postalCode`). */
export const fieldId = (path: string) => `sa-${path.replace(/\[(\d+)\]/g, '-$1').replace(/\./g, '-')}`

/**
 * Field errors carried by an API error: `extensions.violations` (all broken rules of a save or submit) or, for
 * APPLICATION_INCOMPLETE, `extensions.fields` (every missing field, as REQUIRED). null when the error has none.
 */
export function fieldErrorsOf(error: unknown): FieldErrors | null {
  const [first] = errorExtensions(error)
  if (!first) return null
  const errors: FieldErrors = {}
  if (first.code === 'APPLICATION_INCOMPLETE' && Array.isArray(first.fields)) {
    for (const field of first.fields) if (typeof field === 'string' && !errors[field]) errors[field] = { rule: 'REQUIRED' }
  } else if (Array.isArray(first.violations)) {
    for (const violation of first.violations as Array<Record<string, unknown>>) {
      if (typeof violation?.field !== 'string' || typeof violation.rule !== 'string' || errors[violation.field]) continue
      errors[violation.field] = typeof violation.reason === 'string' ? { rule: violation.rule, reason: violation.reason } : { rule: violation.rule }
    }
  }
  return Object.keys(errors).length ? errors : null
}

/** Text for a field error: `storeApplication.rules.<RULE>_<REASON>`, then `<RULE>`, then a generic one. */
export function ruleMessage(error: FieldError): string {
  const base = 'storeApplication.rules'
  if (error.reason && i18n.exists(`${base}.${error.rule}_${error.reason}`)) return i18n.t(`${base}.${error.rule}_${error.reason}`)
  if (i18n.exists(`${base}.${error.rule}`)) return i18n.t(`${base}.${error.rule}`)
  return i18n.t(`${base}.INVALID_VALUE`)
}

/** Text for an API error of the application flow, with the structured details the generic helper does not use. */
export function applicationErrorMessage(error: unknown): string {
  const [first] = errorExtensions(error)
  if (first?.code === 'VERIFICATION_CODE_INVALID' && typeof first.attemptsRemaining === 'number') {
    return i18n.t('storeApplication.verify.codeInvalidAttempts', { count: first.attemptsRemaining })
  }
  if (first?.code === 'RATE_LIMITED' && typeof first.retryAfterSeconds === 'number') {
    return i18n.t('storeApplication.verify.rateLimitedFor', { count: Math.max(1, Math.ceil(first.retryAfterSeconds / 60)) })
  }
  return errorMessage(error)
}

/** Text for a failed document upload or removal: local checks, the storage, and the API's document errors. */
export function documentErrorMessage(error: unknown): string {
  const base = 'storeApplication.documents.errors'
  if (error instanceof UploadError) return i18n.t(`${base}.${error.code}`, { mb: 10 })
  const [first] = errorExtensions(error)
  const code = first?.code
  if (code === 'UPLOAD_VERIFICATION_FAILED' && typeof first?.reason === 'string' && i18n.exists(`${base}.VERIFICATION_${first.reason}`)) {
    return i18n.t(`${base}.VERIFICATION_${first.reason}`)
  }
  if (code === 'SERVICE_UNAVAILABLE' && first?.service === 'STORE_APPLICATION_DOCUMENTS') return i18n.t(`${base}.UNAVAILABLE`)
  if (code === 'DOCUMENT_TOO_LARGE') {
    const mb = typeof first?.maxBytes === 'number' ? Math.floor(first.maxBytes / (1024 * 1024)) : 10
    return i18n.t(`${base}.DOCUMENT_TOO_LARGE`, { mb })
  }
  if (code === 'INVALID_DOCUMENT_TYPE' || code === 'UPLOAD_NOT_FOUND') return i18n.t(`${base}.${code}`)
  if (code === 'VALIDATION_ERROR' && Array.isArray(first?.violations)) {
    const rule = (first.violations as Array<{ rule?: unknown }>).map(v => v?.rule).find(r => typeof r === 'string' && i18n.exists(`${base}.${r}`))
    if (typeof rule === 'string') return i18n.t(`${base}.${rule}`)
  }
  return applicationErrorMessage(error)
}

/** Name of a document slot: its kind, plus the branch number for per-branch documents. */
export function documentLabel(kind: string, branchIndex: number | null | undefined): string {
  const name = i18n.t(`storeApplication.documentKinds.${kind}`)
  return branchIndex === null || branchIndex === undefined ? name : `${name} · ${i18n.t('storeApplication.branches.branchLegend', { number: branchIndex + 1 })}`
}

/**
 * Readable name of a field path for the error summary: `fields.<parent>_<field>`, then `fields.<field>`, prefixed
 * with the branch or employee number (`branches[1].address.postalCode` → "Sucursal 2 · Código postal").
 */
export function pathLabel(path: string): string {
  const document = /^documents\.([A-Z_]+)(?:\[(\d+)\])?/.exec(path)
  if (document) return documentLabel(document[1], document[2] === undefined ? null : Number(document[2]))
  const segments = path.split('.').map(segment => segment.replace(/\[\d+\]$/, ''))
  const last = segments.at(-1) ?? path
  const keys = [
    segments.length > 1 ? `storeApplication.fields.${segments.slice(-2).join('_')}` : null,
    `storeApplication.fields.${last}`,
  ].filter((key): key is string => key !== null)
  const key = keys.find(candidate => i18n.exists(candidate))
  const name = key ? i18n.t(key) : i18n.t('storeApplication.fields.unknown')
  const indexed = /^(branches|employees)\[(\d+)\]\./.exec(path)
  if (!indexed) return name
  const number = Number(indexed[2]) + 1
  const owner = indexed[1] === 'branches'
    ? i18n.t('storeApplication.branches.branchLegend', { number })
    : i18n.t('storeApplication.employees.employeeLegend', { number })
  return `${owner} · ${name}`
}
