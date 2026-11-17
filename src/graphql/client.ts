import { ApolloClient, ApolloLink, HttpLink, InMemoryCache } from '@apollo/client'
import { SetContextLink } from '@apollo/client/link/context'
import { getToken } from '../auth/tokenStorage'

export const DEFAULT_GRAPHQL_URL = 'http://localhost:4000/'

export function graphqlUrl(): string {
  return import.meta.env.VITE_GRAPHQL_URL || DEFAULT_GRAPHQL_URL
}

/** Adds `Authorization: Bearer <token>` only when a token is stored. */
export const authLink = new SetContextLink(({ headers }) => {
  const token = getToken()
  return { headers: token ? { ...headers, authorization: `Bearer ${token}` } : headers }
})

export function createApolloClient(uri: string = graphqlUrl()) {
  return new ApolloClient({
    link: ApolloLink.from([authLink, new HttpLink({ uri })]),
    cache: new InMemoryCache(),
  })
}
