import { CombinedGraphQLErrors, ServerError } from '@apollo/client/errors'
import i18n from '../i18n'

function codesOf(errors: ReadonlyArray<{ extensions?: unknown }>): string[] {
  return errors.flatMap((entry) => {
    const code = (entry.extensions as { code?: unknown } | undefined)?.code
    return typeof code === 'string' ? [code] : []
  })
}

/** Reads the `extensions.code` of GraphQL errors, including ones carried by a non-200 HTTP response. */
export function errorCodes(error: unknown): string[] {
  if (CombinedGraphQLErrors.is(error)) return codesOf(error.errors)
  if (ServerError.is(error)) {
    try {
      const body = JSON.parse(error.bodyText) as { errors?: unknown }
      if (Array.isArray(body.errors)) return codesOf(body.errors)
    } catch {
      // Not a GraphQL error body: treated as a network failure.
    }
  }
  return []
}

export function hasErrorCode(error: unknown, code: string): boolean {
  return errorCodes(error).includes(code)
}

/** Translation key for an error: its API code when we have text for it, `NETWORK` for transport failures. */
export function errorKey(error: unknown): string {
  const [code] = errorCodes(error)
  if (code) return i18n.exists(`errors.${code}`) ? `errors.${code}` : 'errors.UNKNOWN'
  if (CombinedGraphQLErrors.is(error)) return 'errors.UNKNOWN'
  return error ? 'errors.NETWORK' : 'errors.UNKNOWN'
}

/** User-facing text for an Apollo error, in the active language. Never shows the API's `message`. */
export function errorMessage(error: unknown): string {
  return i18n.t(errorKey(error))
}
