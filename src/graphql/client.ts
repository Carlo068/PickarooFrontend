import { ApolloClient, ApolloLink, HttpLink, InMemoryCache, Observable } from '@apollo/client'
import { SetContextLink } from '@apollo/client/link/context'
import { ErrorLink } from '@apollo/client/link/error'
import { clearToken, getRefreshToken, getToken, saveSessionToken } from '../auth/tokenStorage'
import { emitSessionExpired } from '../auth/sessionEvents'
import { hasErrorCode } from './errors'
import { LOCALLY_HANDLED_OPERATIONS } from './operations'

export const DEFAULT_GRAPHQL_URL = 'http://localhost:4000/'

export function graphqlUrl(): string {
  return import.meta.env.VITE_GRAPHQL_URL || DEFAULT_GRAPHQL_URL
}

/** Adds `Authorization: Bearer <token>` only when a token is stored. */
export const authLink = new SetContextLink(({ headers }) => {
  const token = getToken()
  return { headers: token ? { ...headers, authorization: `Bearer ${token}` } : headers }
})

/**
 * Any operation answered with UNAUTHENTICATED while a token is stored means the session is dead:
 * drop the token and tell the AuthProvider, which signs out and goes to /login. Login, logout and the
 * session restore handle their own errors, and without a token there is nothing to expire.
 */
let refreshInFlight: Promise<string | null> | null = null

async function rotateRefreshToken(): Promise<string | null> {
  const refreshToken = getRefreshToken()
  if (!refreshToken) return null
  const response = await fetch(graphqlUrl(), {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ operationName: 'RefreshSession', query: `mutation RefreshSession($token: String!) { refreshToken(token: $token) { token expiresIn refreshToken } }`, variables: { token: refreshToken } }),
  })
  const result = await response.json()
  const session = result?.data?.refreshToken
  if (!response.ok || result?.errors?.length || !session) return null
  saveSessionToken(session.token, session.expiresIn, session.refreshToken)
  return session.token
}

export const sessionErrorLink = new ErrorLink(({ error, operation, forward }) => {
  if (LOCALLY_HANDLED_OPERATIONS.includes(operation.operationName ?? '')) return
  if (!hasErrorCode(error, 'UNAUTHENTICATED') || !getToken()) return
  if (operation.getContext().didRetryAuth) {
    clearToken(); emitSessionExpired(); return
  }
  refreshInFlight ??= rotateRefreshToken().finally(() => { refreshInFlight = null })
  return new Observable(observer => {
    void refreshInFlight!.then(token => {
      if (!token) { clearToken(); emitSessionExpired(); observer.error(error); return }
      operation.setContext(({ headers = {} }) => ({ headers: { ...headers, authorization: `Bearer ${token}` }, didRetryAuth: true }))
      forward(operation).subscribe(observer)
    }).catch(cause => { clearToken(); emitSessionExpired(); observer.error(cause) })
  })
})

export function createApolloClient(uri: string = graphqlUrl()) {
  return new ApolloClient({
    link: ApolloLink.from([sessionErrorLink, authLink, new HttpLink({ uri })]),
    cache: new InMemoryCache(),
  })
}
