import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StoreContext } from '../../../dashboard/StoreContext'
import type { StoreContextValue } from '../../../dashboard/StoreContext'
import OrdersPage, { MODE_AUTO_LOAD_PAGES } from './OrdersPage'

const calls = vi.hoisted(() => ({ loadMore: 0 }))

// A list with nothing for the chosen mode and more pages behind it, whose "load more" is over before React renders it
// started: `loadingMore` goes true and false inside one batch, so no render ever shows it true. The real hook can do this
// when its response lands before the render, which depends on timing; here it always does.
vi.mock('../../../dashboard/orders/useOrderList', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../dashboard/orders/useOrderList')>()
  const { useCallback, useState } = await import('react')
  return {
    ...actual,
    useOrderList: () => {
      const [state, setState] = useState({ loadingMore: false, moreLoads: 0 })
      const loadMore = useCallback(async () => {
        calls.loadMore += 1
        setState((prev) => ({ loadingMore: true, moreLoads: prev.moreLoads }))
        setState((prev) => ({ loadingMore: false, moreLoads: prev.moreLoads + 1 }))
      }, [])
      return {
        rows: [],
        hasMore: true,
        loading: false,
        error: null,
        refreshing: false,
        updatedAt: null,
        refresh: async () => {},
        poll: async () => {},
        loadMore,
        ...state,
      }
    },
  }
})

const store: StoreContextValue = {
  stores: [{ id: 's1', name: 'Centro' }],
  allStoresScope: false,
  scope: { kind: 'store', id: 's1' },
  store: { id: 's1', name: 'Centro' },
  setStoreId: () => {},
  loading: false,
}

beforeEach(() => {
  calls.loadMore = 0
})

describe('mode filter auto-loading', () => {
  it('goes on to the next page when a load ends before the screen ever showed it running', async () => {
    render(
      <StoreContext.Provider value={store}>
        <MemoryRouter initialEntries={['/app/sucursal/pedidos?status=PENDING&mode=DELIVERY']}>
          <OrdersPage />
        </MemoryRouter>
      </StoreContext.Provider>,
    )
    expect(await screen.findByText(/Ningún pedido cargado coincide con esta modalidad/)).toBeInTheDocument()
    expect(calls.loadMore).toBe(MODE_AUTO_LOAD_PAGES)
  })
})
