import { delay, HttpResponse } from 'msw'
import { gateway } from '../test/fixtures'
import { describe, expect, it } from 'vitest'
import { clearToken, getToken, setToken } from '../auth/tokenStorage'
import { server } from '../test/server'
import { createApolloClient } from './client'
import { CategoriesQuery } from './operations'
import { StartStoreApplicationMutation } from '../storeApplication/operations'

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

  it('never sends the session token with the public store application operations', async () => {
    const seen: Array<string | null> = []
    server.use(gateway.mutation('StartStoreApplication', ({ request }) => {
      seen.push(request.headers.get('authorization'))
      return HttpResponse.json({ data: { startStoreApplication: { accepted: true } } })
    }))
    setToken('secret-token')
    await createApolloClient('http://localhost:4000/').mutate({ mutation: StartStoreApplicationMutation, variables: { email: 'a@b.test' } })
    expect(seen).toEqual([null])
  })

  it('retries a late UNAUTHENTICATED response with the current token without clearing a newer login', async () => {
    clearToken()
    setToken('old-token')
    const seen: Array<string | null> = []
    let signalStarted!: () => void
    const firstRequestStarted = new Promise<void>(resolve => { signalStarted = resolve })
    server.use(gateway.query('StorefrontCategories', async ({ request }) => {
      const authorization = request.headers.get('authorization')
      seen.push(authorization)
      if (authorization === 'Bearer old-token') {
        signalStarted()
        await delay(50)
        return HttpResponse.json({ errors: [{ message: 'expired', extensions: { code: 'UNAUTHENTICATED' } }] })
      }
      return HttpResponse.json({ data: { categories: [] } })
    }))

    const pending = createApolloClient('http://localhost:4000/').query({ query: CategoriesQuery })
    await firstRequestStarted
    setToken('new-token')
    await expect(pending).resolves.toMatchObject({ data: { categories: [] } })

    expect(seen).toEqual(['Bearer old-token', 'Bearer new-token'])
    expect(getToken()).toBe('new-token')
  })
})
