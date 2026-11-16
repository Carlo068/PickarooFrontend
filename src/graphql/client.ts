import { ApolloClient, ApolloLink, HttpLink, InMemoryCache } from '@apollo/client'
import { SetContextLink } from '@apollo/client/link/context'
import { ErrorLink } from '@apollo/client/link/error'
import { clearToken, getToken } from '../auth/tokenStorage'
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
export const sessionErrorLink = new ErrorLink(({ error, operation }) => {
  if (LOCALLY_HANDLED_OPERATIONS.includes(operation.operationName ?? '')) return
  if (!hasErrorCode(error, 'UNAUTHENTICATED') || !getToken()) return
  clearToken()
  emitSessionExpired()
})

export function createApolloClient(uri: string = graphqlUrl()) {
  return new ApolloClient({
    link: ApolloLink.from([sessionErrorLink, authLink, new HttpLink({ uri })]),
    cache: new InMemoryCache(),
  })
}
