import { ApolloProvider } from '@apollo/client/react'
import { render, screen, waitFor } from '@testing-library/react'
import { HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { AuthContext } from '../auth/AuthContext'
import type { AuthContextValue } from '../auth/AuthContext'
import { createApolloClient } from '../graphql/client'
import { allStores } from '../test/auth'
import { gateway } from '../test/fixtures'
import { server } from '../test/server'
import { StoreProvider } from './StoreProvider'
import { storeChoiceKey } from './storeChoice'
import { useCurrentStore } from './useCurrentStore'

function Probe() {
  const { scope, loading, store } = useCurrentStore()
  return <div data-testid="state">{JSON.stringify({ scope, loading, store: store?.name ?? null })}</div>
}

const state = () => JSON.parse(screen.getByTestId('state').textContent ?? '{}') as {
  scope: { kind: string; id?: string }
  loading: boolean
  store: string | null
}

function mount(permissions: string[], stores: { id: string; name: string }[]) {
  const auth = {
    user: { id: 'u7', name: 'Test', email: 't@pickaroo.test', role: 'STAFF' },
    access: { userId: 'u7', role: 'STAFF', permissions, stores, degraded: false },
  } as unknown as AuthContextValue
  return render(
    <ApolloProvider client={createApolloClient('http://localhost:4000/')}>
      <AuthContext.Provider value={auth}>
        <StoreProvider>
          <Probe />
        </StoreProvider>
      </AuthContext.Provider>
    </ApolloProvider>,
  )
}

const centro = { id: 's1', name: 'Centro' }
const storesOk = (delay?: Promise<void>) =>
  gateway.query('Stores', async () => {
    await delay
    return HttpResponse.json({ data: { stores: allStores } })
  })

describe('useCurrentStore scope', () => {
  it('is "store" for a user with a store', () => {
    mount(['orders:prepare'], [centro])
    expect(state()).toEqual({ scope: { kind: 'store', id: 's1' }, loading: false, store: 'Centro' })
  })

  it('is "none", not "all", for a user without any store', () => {
    mount(['orders:prepare'], [])
    expect(state()).toEqual({ scope: { kind: 'none' }, loading: false, store: null })
  })

  it('is "all" for an all-stores user who has not chosen a store, once the list is in', async () => {
    server.use(storesOk())
    mount(['orders:prepare', 'scope:all_stores'], [])
    expect(state().loading).toBe(true)
    await waitFor(() => expect(state().loading).toBe(false))
    expect(state()).toEqual({ scope: { kind: 'all' }, loading: false, store: null })
  })

  it('keeps the saved store while the full list loads instead of falling back to "all"', async () => {
    window.localStorage.setItem(storeChoiceKey('u7'), 's2')
    let release!: () => void
    server.use(storesOk(new Promise<void>((resolve) => { release = resolve })))
    mount(['orders:prepare', 'scope:all_stores'], [])

    expect(state()).toEqual({ scope: { kind: 'store', id: 's2' }, loading: true, store: null })
    release()
    await waitFor(() => expect(state().loading).toBe(false))
    expect(state()).toEqual({ scope: { kind: 'store', id: 's2' }, loading: false, store: 'Norte' })
  })

  it('falls back to "all" after loading when the saved store no longer exists', async () => {
    window.localStorage.setItem(storeChoiceKey('u7'), 'gone')
    server.use(storesOk())
    mount(['orders:prepare', 'scope:all_stores'], [])
    expect(state().scope).toEqual({ kind: 'store', id: 'gone' })
    await waitFor(() => expect(state().loading).toBe(false))
    expect(state().scope).toEqual({ kind: 'all' })
  })

  it('remembering "All stores" stays "all" while loading', async () => {
    window.localStorage.setItem(storeChoiceKey('u7'), '__all__')
    server.use(storesOk())
    mount(['orders:prepare', 'scope:all_stores'], [])
    expect(state()).toEqual({ scope: { kind: 'all' }, loading: true, store: null })
    await waitFor(() => expect(state().loading).toBe(false))
    expect(state().scope).toEqual({ kind: 'all' })
  })
})
