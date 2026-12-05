import { describe, expect, it } from 'vitest'
import { DEFAULT_GRAPHQL_URL, resolveGraphqlUrl } from './url'

describe('GraphQL endpoint configuration', () => {
  it('uses the local default only outside production', () => {
    expect(resolveGraphqlUrl(undefined, false)).toBe(DEFAULT_GRAPHQL_URL)
  })

  it('requires an endpoint for a production build', () => {
    expect(() => resolveGraphqlUrl(undefined, true)).toThrow(/VITE_GRAPHQL_URL must be set/)
    expect(() => resolveGraphqlUrl('  ', true)).toThrow(/VITE_GRAPHQL_URL must be set/)
  })

  it('requires an absolute HTTPS endpoint that is not localhost in production', () => {
    expect(resolveGraphqlUrl('https://pickaroo-api.onrender.com/', true)).toBe('https://pickaroo-api.onrender.com/')
    expect(() => resolveGraphqlUrl('not-an-url', true)).toThrow(/absolute HTTPS URL/)
    expect(() => resolveGraphqlUrl('http://localhost:4000/', true)).toThrow(/HTTPS/)
    expect(() => resolveGraphqlUrl('https://127.0.0.1:4000/', true)).toThrow(/localhost/)
  })
})
