import { ApolloClient, ApolloLink, HttpLink, InMemoryCache, Observable } from '@apollo/client'
import { SetContextLink } from '@apollo/client/link/context'
import { ErrorLink } from '@apollo/client/link/error'
import { clearTokenIfMatches, getRefreshToken, getToken, saveSessionToken } from '../auth/tokenStorage'
import { emitSessionExpired } from '../auth/sessionEvents'
import { hasErrorCode } from './errors'
import { INVITATION_PUBLIC_OPERATIONS } from '../invitation/operations'
import { STORE_APPLICATION_OPERATIONS } from '../storeApplication/operations'
import { LOCALLY_HANDLED_OPERATIONS } from './operations'
import { resolveGraphqlUrl } from './url'

export { DEFAULT_GRAPHQL_URL } from './url'

export function graphqlUrl(): string {
  return resolveGraphqlUrl(import.meta.env.VITE_GRAPHQL_URL, import.meta.env.PROD)
}

const isAnonymous = (operationName: string | undefined) =>
  STORE_APPLICATION_OPERATIONS.includes(operationName ?? '') || INVITATION_PUBLIC_OPERATIONS.includes(operationName ?? '')

/** Adds `Authorization: Bearer <token>` only when a token is stored, never to the public store application and invitation operations. */
export const authLink = new SetContextLink(({ headers }, operation) => {
  if (isAnonymous(operation.operationName)) return { headers }
  const token = getToken()
  return { headers: token ? { ...headers, authorization: `Bearer ${token}` } : headers }
})

/**
 * Any operation answered with UNAUTHENTICATED while a token is stored means the session is dead:
 * drop the token and tell the AuthProvider, which signs out and goes to /login. Login, logout and the
 * session restore handle their own errors, and without a token there is nothing to expire.
 */
interface RefreshAttempt {
  accessToken: string
  promise: Promise<string | null>
}

let refreshInFlight: RefreshAttempt | null = null

async function rotateRefreshTokenFor(accessToken: string): Promise<string | null> {
  if (getToken() !== accessToken) return getToken()
  const refreshToken = getRefreshToken()
  if (!refreshToken) return null
  const response = await fetch(graphqlUrl(), {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ operationName: 'RefreshSession', query: `mutation RefreshSession($token: String!) { refreshToken(token: $token) { token expiresIn refreshToken } }`, variables: { token: refreshToken } }),
  })
  const result = await response.json()
  const session = result?.data?.refreshToken
  if (!response.ok || result?.errors?.length || !session) return null
  // A user may have signed out or changed accounts while refresh was in flight.
  if (getToken() !== accessToken) return getToken()
  saveSessionToken(session.token, session.expiresIn, session.refreshToken)
  return session.token
}

function rotateRefreshToken(accessToken: string): Promise<string | null> {
  if (getToken() !== accessToken) return Promise.resolve(getToken())
  if (refreshInFlight?.accessToken === accessToken) return refreshInFlight.promise

  const attempt: RefreshAttempt = {
    accessToken,
    promise: rotateRefreshTokenFor(accessToken),
  }
  refreshInFlight = attempt
  void attempt.promise.finally(() => {
    if (refreshInFlight === attempt) refreshInFlight = null
  }).catch(() => undefined)
  return attempt.promise
}

function retryWithToken(operation: ApolloLink.Operation, forward: ApolloLink.ForwardFunction, token: string): Observable<ApolloLink.Result> {
  operation.setContext(({ headers = {} }) => ({
    headers: { ...headers, authorization: `Bearer ${token}` },
    didRetryAuth: true,
  }))
  return forward(operation)
}

export const sessionErrorLink = new ErrorLink(({ error, operation, forward }) => {
  if (LOCALLY_HANDLED_OPERATIONS.includes(operation.operationName ?? '') || isAnonymous(operation.operationName)) return
  if (!hasErrorCode(error, 'UNAUTHENTICATED')) return

  const currentToken = getToken()
  if (!currentToken) return
  const authorization = operation.getContext().headers?.authorization
  const failedToken = typeof authorization === 'string' && authorization.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length)
    : null
  const didRetry = operation.getContext().didRetryAuth === true

  // A request from an old account must never clear a newer login. Retry once with the live token.
  if (failedToken !== currentToken) {
    if (didRetry) return
    return retryWithToken(operation, forward, currentToken)
  }

  if (didRetry) {
    if (clearTokenIfMatches(failedToken)) emitSessionExpired()
    return
  }

  const refresh = rotateRefreshToken(failedToken)
  return new Observable(observer => {
    void refresh.then(token => {
      const latestToken = getToken()
      if (latestToken && latestToken !== failedToken) {
        retryWithToken(operation, forward, latestToken).subscribe(observer)
        return
      }
      if (!token) {
        if (clearTokenIfMatches(failedToken)) emitSessionExpired()
        observer.error(error)
        return
      }
      if (latestToken !== token) {
        observer.error(error)
        return
      }
      retryWithToken(operation, forward, token).subscribe(observer)
    }).catch(cause => {
      const latestToken = getToken()
      if (latestToken && latestToken !== failedToken) {
        retryWithToken(operation, forward, latestToken).subscribe(observer)
        return
      }
      if (clearTokenIfMatches(failedToken)) emitSessionExpired()
      observer.error(cause)
    })
  })
})

export function createApolloClient(uri: string = graphqlUrl()) {
  return new ApolloClient({
    link: ApolloLink.from([sessionErrorLink, authLink, new HttpLink({ uri })]),
    cache: new InMemoryCache(),
  })
}
