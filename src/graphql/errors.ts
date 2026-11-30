import { CombinedGraphQLErrors, ServerError } from '@apollo/client/errors'
import i18n from '../i18n'

type ErrorExtensions = Record<string, unknown> & { code?: unknown }

function extensionsOf(errors: ReadonlyArray<{ extensions?: unknown }>): ErrorExtensions[] {
  return errors.flatMap((entry) => {
    const extensions = entry.extensions as ErrorExtensions | undefined
    return typeof extensions?.code === 'string' ? [extensions] : []
  })
}

/** The `extensions` (code plus structured fields) of GraphQL errors, including ones carried by a non-200 HTTP response. */
export function errorExtensions(error: unknown): ErrorExtensions[] {
  if (CombinedGraphQLErrors.is(error)) return extensionsOf(error.errors)
  if (ServerError.is(error)) {
    try {
      const body = JSON.parse(error.bodyText) as { errors?: unknown }
      if (Array.isArray(body.errors)) return extensionsOf(body.errors)
    } catch {
      // Not a GraphQL error body: treated as a network failure.
    }
  }
  return []
}

/** Reads the `extensions.code` of GraphQL errors. */
export function errorCodes(error: unknown): string[] {
  return errorExtensions(error).map((extensions) => extensions.code as string)
}

export function hasErrorCode(error: unknown, code: string): boolean {
  return errorCodes(error).includes(code)
}

/**
 * Translation key for an error: its API code when we have text for it, `NETWORK` for transport failures.
 * `FORBIDDEN` is refined by its `extensions.reason` (`errors.FORBIDDEN_<reason>`) when that text exists.
 */
export function errorKey(error: unknown): string {
  const [first] = errorExtensions(error)
  if (first) {
    const code = first.code as string
    if (code === 'FORBIDDEN' && typeof first.reason === 'string' && i18n.exists(`errors.FORBIDDEN_${first.reason}`)) {
      return `errors.FORBIDDEN_${first.reason}`
    }
    return i18n.exists(`errors.${code}`) ? `errors.${code}` : 'errors.UNKNOWN'
  }
  if (CombinedGraphQLErrors.is(error)) return 'errors.UNKNOWN'
  return error ? 'errors.NETWORK' : 'errors.UNKNOWN'
}

/**
 * The `extensions` fields the error texts use as `{{field}}`. Only these, and only as text or numbers, reach i18next:
 * spreading all of `extensions` would let the server set its own options (`lng`, `count`, `defaultValue`,
 * `interpolation`...).
 */
export const ERROR_TEXT_FIELDS = ['name', 'requested', 'available', 'minLength', 'maxLength', 'retryAfterSeconds', 'min', 'max', 'field'] as const

function textValues(extensions: ErrorExtensions | undefined): Record<string, string | number> {
  const values: Record<string, string | number> = {}
  for (const field of ERROR_TEXT_FIELDS) {
    const value = extensions?.[field]
    if (typeof value === 'string' || typeof value === 'number') values[field] = value
  }
  return values
}

/**
 * User-facing text for an Apollo error, in the active language. Never shows the API's `message`.
 * The structured `extensions` fields in `ERROR_TEXT_FIELDS` are available to the text as `{{field}}`.
 */
export function errorMessage(error: unknown): string {
  const [first] = errorExtensions(error)
  return i18n.t(errorKey(error), textValues(first))
}
