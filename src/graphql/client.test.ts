import { HttpResponse } from 'msw'
import { gateway } from '../test/fixtures'
import { describe, expect, it } from 'vitest'
import { clearToken, setToken } from '../auth/tokenStorage'
import { server } from '../test/server'
import { createApolloClient } from './client'
import { CategoriesQuery } from './operations'

function captureAuthorization() {
  const seen: Array<string | null> = []
  server.use(
    gateway.query('StorefrontCategories', ({ request }) => {
      seen.push(request.headers.get('authorization'))
      return HttpResponse.json({ data: { categories: [] } })
    }),
  )
  return seen
}

describe('auth link', () => {
  it('sends no Authorization header without a token', async () => {
    const seen = captureAuthorization()
    clearToken()
    await createApolloClient('http://localhost:4000/').query({ query: CategoriesQuery })
    expect(seen).toEqual([null])
  })

  it('sends Authorization: Bearer <token> when a token exists', async () => {
    const seen = captureAuthorization()
    setToken('secret-token')
    await createApolloClient('http://localhost:4000/').query({ query: CategoriesQuery })
    expect(seen).toEqual(['Bearer secret-token'])
  })
})
