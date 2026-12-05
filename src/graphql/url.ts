export const DEFAULT_GRAPHQL_URL = 'http://localhost:4000/'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '0.0.0.0'])

/** Resolve the API endpoint, refusing unsafe or missing production configuration. */
export function resolveGraphqlUrl(configuredUrl: string | undefined, production: boolean): string {
  const value = configuredUrl?.trim()
  if (!value) {
    if (production) throw new Error('VITE_GRAPHQL_URL must be set when building PickarooFrontend for production.')
    return DEFAULT_GRAPHQL_URL
  }

  if (production) {
    let parsed: URL
    try {
      parsed = new URL(value)
    } catch {
      throw new Error('VITE_GRAPHQL_URL must be an absolute HTTPS URL in production.')
    }
    if (parsed.protocol !== 'https:' || LOCAL_HOSTS.has(parsed.hostname.toLowerCase())) {
      throw new Error('VITE_GRAPHQL_URL must use HTTPS and cannot point to localhost in production.')
    }
  }

  return value
}
