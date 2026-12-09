import { ApolloProvider } from '@apollo/client/react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../../../auth/AuthContext'
import type { AuthContextValue } from '../../../auth/AuthContext'
import { createApolloClient } from '../../../graphql/client'
import { PAGE_SIZE, mergePolled, mergeStreams } from '../../../dashboard/orders/useOrderList'
import type { OrderRow, Stream } from '../../../dashboard/orders/useOrderList'
import { storeChoiceKey } from '../../../dashboard/storeChoice'
import { formatMoney } from '../../../format'
import i18n from '../../../i18n'
import { allStores, deliveryAccess, deliveryUser, errorResponse, sessionHandler, staffAccess, storeSession } from '../../../test/auth'
import type { Kind } from '../../../test/auth'
import { gateway } from '../../../test/fixtures'
import { deliveryAddress, makeOrder, ordersGateway, productLine, stores } from '../../../test/orders'
import type { FakeOrder } from '../../../test/orders'
import { renderApp } from '../../../test/render'
import { server } from '../../../test/server'
import OrderDetail from './OrderDetail'

beforeEach(() => storeSession())

const LIST = '/app/sucursal/pedidos'
const storesHandler = () => gateway.query('Stores', () => HttpResponse.json({ data: { stores: allStores } }))
const statusGroup = () => screen.getByRole('group', { name: 'Pedidos a mostrar' })
const modeSelect = () => screen.getByRole('combobox', { name: 'Modalidad' })
const location = () => screen.getByTestId('location').textContent
const detailPanel = () => screen.getByRole('complementary', { name: 'Detalle del pedido' })
const numbers = () => within(screen.getByRole('table')).getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[0].textContent)
const requestedStatuses = (api: ReturnType<typeof ordersGateway>) => api.calls.list.map((vars) => vars.status ?? null)

async function open(kind: Kind, orders: FakeOrder[], route = LIST, overrides: Record<string, unknown> = {}) {
  const api = ordersGateway(orders)
  server.use(sessionHandler(kind, overrides), storesHandler(), ...api.handlers)
  const result = renderApp(route)
  await screen.findByRole('navigation', { name: 'Menú del panel' })
  return { api, ...result }
}

/** A mixed batch: every status once, newest order last. */
const everyStatus = () =>
  ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'IN_DELIVERY', 'DELIVERED', 'CANCELLED'].map((status, index) =>
    makeOrder(index + 1, { status, mode: status === 'IN_DELIVERY' ? 'DELIVERY' : 'PICKUP' }),
  )

describe('list', () => {
  it('shows the orders of the store the user works at, as a table', async () => {
    const own = makeOrder(2, { mode: 'DELIVERY', status: 'READY', total: 349.5, items: [productLine('A', 1, 1), productLine('B', 1, 1)] })
    const { api } = await open('staff', [makeOrder(1, { store: stores.norte }), own])
    await screen.findByText('PK-0002')
    expect(screen.queryByText('PK-0001')).not.toBeInTheDocument()
    expect(api.calls.list.length).toBeGreaterThan(0)
    expect(api.calls.list.every((vars) => vars.storeId === 's1')).toBe(true)

    const headers = within(screen.getByRole('table')).getAllByRole('columnheader').map((h) => h.textContent)
    expect(headers).toEqual(['Pedido', 'Hecho', 'Cliente', 'Modalidad', 'Estado', 'Pago', 'Artículos', 'Total'])
    const row = screen.getByRole('row', { name: /PK-0002/ })
    expect(within(row).getByText('Cliente 2')).toBeInTheDocument()
    expect(within(row).getByText('A domicilio')).toBeInTheDocument()
    expect(within(row).getByText('Listo')).toBeInTheDocument()
    expect(within(row).getByText('2 artículos')).toBeInTheDocument()
    expect(within(row).getByText(formatMoney(349.5, 'es'))).toBeInTheDocument()
  })

  it('shows the time placed as relative text with the exact time below it', async () => {
    await open('staff', [makeOrder(1)])
    const row = await screen.findByRole('row', { name: /PK-0001/ })
    const time = row.querySelector('time') as HTMLTimeElement
    expect(time).toHaveAttribute('datetime', makeOrder(1).createdAt)
    expect(time).toHaveTextContent(new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(makeOrder(1).createdAt)))
    expect(time.textContent).toMatch(/hace/)
  })

  it('translates status and mode in English too', async () => {
    await open('staff', [makeOrder(1, { status: 'IN_DELIVERY', mode: 'DELIVERY' })])
    await screen.findByRole('row', { name: /PK-0001/ })
    await act(() => i18n.changeLanguage('en'))
    const row = screen.getByRole('row', { name: /PK-0001/ })
    expect(within(row).getByText('Out for delivery')).toBeInTheDocument()
    expect(within(row).getByText('Delivery')).toBeInTheDocument()
  })

  it('shows an empty note when nothing matches', async () => {
    await open('staff', [])
    expect(await screen.findByText('No hay pedidos con estos filtros.')).toBeInTheDocument()
  })

  it('shows a translated error with a retry button when the list fails', async () => {
    const api = ordersGateway([makeOrder(1)])
    let failing = true
    server.use(
      sessionHandler('staff'),
      gateway.query('BranchOrders', () => (failing ? errorResponse('INTERNAL_SERVER_ERROR') : HttpResponse.json({ data: { orders: [] } }))),
      ...api.handlers.slice(1),
    )
    renderApp(LIST)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('No pudimos cargar los pedidos')
    expect(alert).toHaveTextContent('El servidor tuvo un problema')
    expect(alert).not.toHaveTextContent('Mensaje interno del API')
    failing = false
    await userEvent.setup().click(screen.getByRole('button', { name: 'Reintentar' }))
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })
})

describe('store scope', () => {
  it('shows an explanatory empty state, and asks for nothing, for a user without a store', async () => {
    const { api } = await open('staff', [makeOrder(1)], LIST, { stores: [] })
    expect(await screen.findByText('Todavía no tienes una sucursal asignada')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(api.calls.list).toEqual([])
  })

  it('"All stores" for an admin sends no store filter and shows the store of each order', async () => {
    const { api } = await open('admin', [makeOrder(1, { store: stores.norte }), makeOrder(2)])
    await screen.findByText('PK-0002')
    expect(api.calls.list.every((vars) => vars.storeId === undefined)).toBe(true)
    expect(within(screen.getByRole('table')).getAllByRole('columnheader').map((h) => h.textContent)).toContain('Sucursal')
    expect(within(screen.getByRole('row', { name: /PK-0001/ })).getByText('Norte')).toBeInTheDocument()
    expect(within(screen.getByRole('row', { name: /PK-0002/ })).getByText('Centro')).toBeInTheDocument()
  })

  it('reloads for the chosen store and drops the store column', async () => {
    const { api } = await open('admin', [makeOrder(1, { store: stores.norte }), makeOrder(2)])
    await screen.findByText('PK-0002')
    await userEvent.setup().selectOptions(screen.getByRole('combobox', { name: 'Sucursal' }), 'Norte')
    await waitFor(() => expect(screen.queryByText('PK-0002')).not.toBeInTheDocument())
    expect(screen.getByText('PK-0001')).toBeInTheDocument()
    expect(api.calls.list.at(-1)?.storeId).toBe('s2')
    expect(within(screen.getByRole('table')).queryByRole('columnheader', { name: 'Sucursal' })).not.toBeInTheDocument()
  })

  it('waits for the full store list, and never asks for "All stores", when an admin had a store saved', async () => {
    window.localStorage.setItem(storeChoiceKey('u4'), 's2')
    let release!: () => void
    const gate = new Promise<void>((resolve) => { release = resolve })
    const api = ordersGateway([makeOrder(1, { store: stores.norte }), makeOrder(2)])
    server.use(
      sessionHandler('admin'),
      gateway.query('Stores', async () => {
        await gate
        return HttpResponse.json({ data: { stores: allStores } })
      }),
      ...api.handlers,
    )
    renderApp(LIST)
    expect(await screen.findByText('Cargando pedidos...')).toBeInTheDocument()
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(api.calls.list).toEqual([])

    release()
    await screen.findByText('PK-0001')
    expect(api.calls.list.length).toBeGreaterThan(0)
    expect(api.calls.list.every((vars) => vars.storeId === 's2')).toBe(true)
    expect(screen.queryByText('PK-0002')).not.toBeInTheDocument()
  })
})

describe('filters', () => {
  it('"Activos" asks for each open status separately and merges them newest first', async () => {
    const { api } = await open('staff', everyStatus())
    await screen.findByText('PK-0005')
    expect([...requestedStatuses(api)].sort()).toEqual(['CONFIRMED', 'IN_DELIVERY', 'PENDING', 'PREPARING', 'READY'])
    expect(numbers()).toEqual(['PK-0005', 'PK-0004', 'PK-0003', 'PK-0002', 'PK-0001'])
    expect(screen.queryByText('PK-0006')).not.toBeInTheDocument()
    expect(screen.queryByText('PK-0007')).not.toBeInTheDocument()
    expect(within(statusGroup()).getByRole('button', { name: 'Activos' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('"Todos" asks once without a status; a single status asks for just that one', async () => {
    const user = userEvent.setup()
    const { api } = await open('staff', everyStatus())
    await screen.findByText('PK-0005')

    api.calls.list.length = 0
    await user.click(within(statusGroup()).getByRole('button', { name: 'Todos' }))
    await screen.findByText('PK-0007')
    expect(requestedStatuses(api)).toEqual([null])
    expect(numbers()).toHaveLength(7)
    expect(location()).toBe(`${LIST}?status=all`)

    api.calls.list.length = 0
    await user.click(within(statusGroup()).getByRole('button', { name: 'Entregado' }))
    await waitFor(() => expect(numbers()).toEqual(['PK-0006']))
    expect(requestedStatuses(api)).toEqual(['DELIVERED'])
    expect(location()).toBe(`${LIST}?status=DELIVERED`)

    await user.click(within(statusGroup()).getByRole('button', { name: 'Activos' }))
    await screen.findByText('PK-0005')
    expect(location()).toBe(LIST)
  })

  it('filters by mode and keeps both filters in the URL', async () => {
    const user = userEvent.setup()
    await open('staff', [
      makeOrder(1, { mode: 'PICKUP', status: 'READY' }),
      makeOrder(2, { mode: 'DELIVERY', status: 'READY' }),
      makeOrder(3, { mode: 'DELIVERY', status: 'PENDING' }),
    ])
    await screen.findByText('PK-0003')
    expect(numbers()).toEqual(['PK-0003', 'PK-0002', 'PK-0001'])

    await user.selectOptions(modeSelect(), 'A domicilio')
    expect(numbers()).toEqual(['PK-0003', 'PK-0002'])
    expect(location()).toBe(`${LIST}?mode=DELIVERY`)

    await user.click(within(statusGroup()).getByRole('button', { name: 'Listo' }))
    await waitFor(() => expect(numbers()).toEqual(['PK-0002']))
    expect(location()).toBe(`${LIST}?mode=DELIVERY&status=READY`)

    await user.selectOptions(modeSelect(), 'Todas')
    await waitFor(() => expect(numbers()).toEqual(['PK-0002', 'PK-0001']))
    expect(location()).toBe(`${LIST}?status=READY`)
  })

  it('restores the filters from the URL after a reload', async () => {
    const { api } = await open(
      'staff',
      [makeOrder(1, { mode: 'PICKUP', status: 'READY' }), makeOrder(2, { mode: 'DELIVERY', status: 'READY' }), makeOrder(3, { status: 'PENDING' })],
      `${LIST}?status=READY&mode=DELIVERY`,
    )
    await waitFor(() => expect(numbers()).toEqual(['PK-0002']))
    expect(requestedStatuses(api)).toEqual(['READY'])
    expect(within(statusGroup()).getByRole('button', { name: 'Listo' })).toHaveAttribute('aria-pressed', 'true')
    expect(modeSelect()).toHaveValue('DELIVERY')
  })

  it('ignores unknown filter values in the URL', async () => {
    await open('staff', [makeOrder(1)], `${LIST}?status=NOPE&mode=ZZZ`)
    await screen.findByText('PK-0001')
    expect(within(statusGroup()).getByRole('button', { name: 'Activos' })).toHaveAttribute('aria-pressed', 'true')
    expect(modeSelect()).toHaveValue('all')
  })
})

describe('pagination', () => {
  const many = (count: number, status = 'PENDING') => Array.from({ length: count }, (_, index) => makeOrder(index + 1, { status }))

  it('loads 20 at a time with "Cargar más" until the list ends', async () => {
    const user = userEvent.setup()
    const { api } = await open('staff', many(45), `${LIST}?status=PENDING`)
    await screen.findByText('PK-0045')
    expect(numbers()).toHaveLength(20)
    expect(api.calls.list.at(-1)).toMatchObject({ limit: 21, offset: 0, status: 'PENDING' })

    await user.click(screen.getByRole('button', { name: 'Cargar más' }))
    await waitFor(() => expect(numbers()).toHaveLength(40))
    expect(api.calls.list.at(-1)).toMatchObject({ limit: 21, offset: 20 })

    await user.click(screen.getByRole('button', { name: 'Cargar más' }))
    await waitFor(() => expect(numbers()).toHaveLength(45))
    expect(api.calls.list.at(-1)).toMatchObject({ offset: 40 })
    expect(screen.queryByRole('button', { name: 'Cargar más' })).not.toBeInTheDocument()
    expect(new Set(numbers()).size).toBe(45)
  })

  it('offers no "Cargar más" when everything fits in one page', async () => {
    await open('staff', many(3), `${LIST}?status=PENDING`)
    await screen.findByText('PK-0003')
    expect(screen.queryByRole('button', { name: 'Cargar más' })).not.toBeInTheDocument()
  })

  it('pages "Activos" per status and never shows a row out of order', async () => {
    const user = userEvent.setup()
    // 25 PENDING orders (the oldest, 1-25) and 25 READY ones (26-50, newer).
    const orders = [...many(25), ...Array.from({ length: 25 }, (_, index) => makeOrder(26 + index, { status: 'READY' }))]
    await open('staff', orders)
    await screen.findByText('PK-0050')
    // Each stream loaded 20 rows: PENDING's newest are 25..6 and READY's 50..31. Rows older than READY's last one (31) could
    // still be preceded by unloaded READY rows, so only 50..31 show until the next page.
    const code = (n: number) => `PK-${String(n).padStart(4, '0')}`
    expect(numbers()).toEqual(Array.from({ length: 20 }, (_, index) => code(50 - index)))

    await user.click(screen.getByRole('button', { name: 'Cargar más' }))
    await waitFor(() => expect(numbers()).toHaveLength(50))
    expect(numbers()).toEqual(Array.from({ length: 50 }, (_, index) => code(50 - index)))
    expect(screen.queryByRole('button', { name: 'Cargar más' })).not.toBeInTheDocument()
  })
})

describe('mergeStreams', () => {
  const row = (n: number) => makeOrder(n) as unknown as OrderRow
  it('holds back rows older than the newest horizon of an unfinished stream', () => {
    const streams: Stream[] = [
      { status: 'PENDING', rows: [row(10), row(9), row(8)], hasMore: true },
      { status: 'READY', rows: [row(7), row(2)], hasMore: false },
    ]
    expect(mergeStreams(streams).map((r) => r.id)).toEqual(['o10', 'o9', 'o8'])
  })

  it('shows everything once every stream is exhausted', () => {
    const streams: Stream[] = [
      { status: 'PENDING', rows: [row(10), row(3)], hasMore: false },
      { status: 'READY', rows: [row(7), row(2)], hasMore: false },
    ]
    expect(mergeStreams(streams).map((r) => r.id)).toEqual(['o10', 'o7', 'o3', 'o2'])
  })
})

describe('auto-refresh', () => {
  let hidden = false
  const setHidden = (value: boolean) => {
    hidden = value
    document.dispatchEvent(new Event('visibilitychange'))
  }

  beforeEach(() => {
    hidden = false
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })
  afterEach(() => {
    vi.useRealTimers()
    // @ts-expect-error restoring jsdom's own property
    delete document.hidden
  })

  const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

  it('reloads every 10 seconds, keeps the same rows in place and shows when it last updated', async () => {
    const { api } = await open('staff', [makeOrder(1), makeOrder(2)])
    await screen.findByText('PK-0002')
    const link = screen.getByRole('link', { name: 'PK-0002' })
    expect(await screen.findByText(/Actualizado/)).not.toHaveAttribute('role')

    const before = api.calls.list.length
    await tick(10_000)
    await waitFor(() => expect(api.calls.list.length).toBe(before * 2))

    api.orders.push(makeOrder(3))
    await tick(10_000)
    await screen.findByText('PK-0003')
    expect(screen.getByRole('link', { name: 'PK-0002' })).toBe(link)
  })

  it('pauses while the tab is hidden and refreshes right away when it is visible again', async () => {
    const { api } = await open('staff', [makeOrder(1)])
    await screen.findByText('PK-0001')
    await waitFor(() => expect(api.calls.list.length).toBeGreaterThan(0))

    setHidden(true)
    const hiddenAt = api.calls.list.length
    await tick(60_000)
    expect(api.calls.list.length).toBe(hiddenAt)

    setHidden(false)
    await waitFor(() => expect(api.calls.list.length).toBeGreaterThan(hiddenAt))
    const visibleAt = api.calls.list.length
    await tick(10_000)
    await waitFor(() => expect(api.calls.list.length).toBeGreaterThan(visibleAt))
  })

  it('the refresh button reloads on demand', async () => {
    const { api } = await open('staff', [makeOrder(1)])
    await screen.findByText('PK-0001')
    const before = api.calls.list.length
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByRole('button', { name: 'Actualizar' }))
    await waitFor(() => expect(api.calls.list.length).toBeGreaterThan(before))
  })
})

const detailedOrder = () =>
  makeOrder(7, {
    status: 'PENDING',
    mode: 'DELIVERY',
    subtotal: 500,
    discountTotal: 20,
    deliveryFee: 39,
    total: 519,
    notes: 'Sin cebolla',
    deliveryAddress,
    user: { __typename: 'User', id: 'c9', name: 'Marta Ruiz', email: 'marta@demo.mx' },
    items: [
      productLine('Arrachera', 2, 100, { discountPercent: 10, lineDiscount: 20, lineTotal: 180 }),
      {
        __typename: 'OrderItem', type: 'PACKAGE', name: 'Paquete Carne Asada', unit: null, quantity: 1, unitPrice: 320,
        discountPercent: 0, lineDiscount: 0, lineTotal: 320,
        contents: [
          { __typename: 'PackageItem', quantity: 2, product: { __typename: 'Product', id: 'p1', name: 'Chorizo', unit: 'KG' } },
          { __typename: 'PackageItem', quantity: 1, product: { __typename: 'Product', id: 'p2', name: 'Tortillas', unit: 'KG' } },
        ],
      },
    ],
  })

describe('detail', () => {
  const money = (amount: number) => formatMoney(amount, 'es')

  it('opens in a side panel from the list, keeping the filters in the URL', async () => {
    const user = userEvent.setup()
    await open('staff', [detailedOrder(), makeOrder(1)], `${LIST}?mode=DELIVERY`)
    await user.click(await screen.findByRole('link', { name: 'PK-0007' }))
    expect(location()).toBe(`${LIST}/o7?mode=DELIVERY`)
    expect(await within(detailPanel()).findByRole('heading', { name: 'Pedido PK-0007' })).toBeInTheDocument()
    expect(screen.getByRole('table')).toBeInTheDocument()
    await user.click(within(detailPanel()).getByRole('link', { name: 'Cerrar detalle' }))
    expect(location()).toBe(`${LIST}?mode=DELIVERY`)
    expect(screen.queryByRole('complementary', { name: 'Detalle del pedido' })).not.toBeInTheDocument()
  })

  it('shows items, nested package contents, totals, customer, address and notes (deep link)', async () => {
    const { api } = await open('staff', [detailedOrder()], `${LIST}/o7`)
    const panel = within(await screen.findByRole('complementary', { name: 'Detalle del pedido' }))
    await panel.findByRole('heading', { name: 'Pedido PK-0007' })
    expect(api.calls.detail).toContain('o7')

    expect(panel.getByText('Marta Ruiz')).toBeInTheDocument()
    expect(panel.getByText('marta@demo.mx')).toBeInTheDocument()
    expect(panel.getByText(/Calle Sol 12/)).toBeInTheDocument()
    expect(panel.getByText(/Chihuahua, Chihuahua, 31000/)).toBeInTheDocument()
    expect(panel.getByText('Sin cebolla')).toBeInTheDocument()
    expect(panel.getByText('Centro')).toBeInTheDocument()

    const arrachera = panel.getByText('Arrachera').closest('li') as HTMLElement
    expect(within(arrachera).getByText(money(180))).toBeInTheDocument()
    expect(arrachera).toHaveTextContent(`2 kg × ${money(100)}`)
    expect(arrachera).toHaveTextContent(`Descuento 10% (−${money(20)})`)

    const pkg = panel.getByText('Paquete Carne Asada').closest('li') as HTMLElement
    const contents = within(within(pkg).getByRole('list', { name: 'Contenido del paquete' }))
    expect(contents.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['2 × Chorizo', '1 × Tortillas'])
    expect(within(pkg).getByText(money(320))).toBeInTheDocument()

    const totals = panel.getByText('Subtotal').closest('dl') as HTMLElement
    expect(totals).toHaveTextContent(money(500))
    expect(totals).toHaveTextContent(`−${money(20)}`)
    expect(totals).toHaveTextContent(money(39))
    expect(totals).toHaveTextContent(money(519))
  })

  it('shows a translated message when the order does not exist', async () => {
    await open('staff', [makeOrder(1)], `${LIST}/nope`)
    expect(await screen.findByText('No encontramos lo que buscas. Puede que ya no exista.')).toBeInTheDocument()
  })

  describe('on a phone', () => {
    beforeEach(() => {
      window.matchMedia = ((query: string) => ({
        matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined,
      })) as unknown as typeof window.matchMedia
    })
    afterEach(() => {
      // @ts-expect-error restoring jsdom, which has no matchMedia
      delete window.matchMedia
    })

    it('lists orders as cards, and an open order replaces the list as a full page', async () => {
      const user = userEvent.setup()
      await open('staff', [detailedOrder(), makeOrder(1)])
      expect(screen.queryByRole('table')).not.toBeInTheDocument()
      const card = await screen.findByRole('link', { name: /PK-0007/ })
      expect(card).toHaveTextContent('Marta Ruiz')
      await user.click(card)

      expect(await screen.findByRole('heading', { name: 'Pedido PK-0007' })).toBeInTheDocument()
      expect(screen.queryByRole('complementary', { name: 'Detalle del pedido' })).not.toBeInTheDocument()
      expect(screen.queryByRole('group', { name: 'Pedidos a mostrar' })).not.toBeInTheDocument()
      await user.click(screen.getByRole('link', { name: 'Volver a los pedidos' }))
      expect(location()).toBe(LIST)
      expect(await screen.findByRole('link', { name: /PK-0001/ })).toBeInTheDocument()
    })

    it('opens a deep link straight on the full page', async () => {
      await open('staff', [detailedOrder()], `${LIST}/o7`)
      expect(await screen.findByRole('heading', { name: 'Pedido PK-0007' })).toBeInTheDocument()
      expect(screen.queryByRole('group', { name: 'Pedidos a mostrar' })).not.toBeInTheDocument()
    })
  })
})

describe('actions', () => {
  const button = (name: string) => screen.getByRole('button', { name })

  it.each([
    ['PENDING', 'PICKUP', 'staff', 'Confirmar pedido', 'CONFIRMED', 'Confirmado'],
    ['CONFIRMED', 'PICKUP', 'staff', 'Empezar a preparar', 'PREPARING', 'En preparación'],
    ['PREPARING', 'DELIVERY', 'staff', 'Marcar como listo', 'READY', 'Listo'],
    ['READY', 'PICKUP', 'staff', 'Marcar como entregado', 'DELIVERED', 'Entregado'],
    ['IN_DELIVERY', 'DELIVERY', 'admin', 'Marcar como entregado', 'DELIVERED', 'Entregado'],
  ] as const)('%s %s as %s: "%s" calls updateOrderStatus(%s) and reloads', async (status, mode, kind, label, next, badge) => {
    const user = userEvent.setup()
    const { api } = await open(kind, [makeOrder(1, { status, mode })], `${LIST}/o1`)
    await screen.findByRole('heading', { name: 'Pedido PK-0001' })
    await waitFor(() => expect(api.calls.list.length).toBeGreaterThan(0))
    const listCalls = api.calls.list.length

    await user.click(button(label))
    await waitFor(() => expect(api.calls.updates).toEqual([{ id: 'o1', status: next }]))
    await waitFor(() => expect(within(detailPanel()).getByText(badge)).toBeInTheDocument())
    await waitFor(() => expect(api.calls.list.length).toBeGreaterThan(listCalls))
    expect(api.calls.cancels).toEqual([])
  })

  it('offers only the actions allowed for the order and the user', async () => {
    await open('staff', [makeOrder(1, { status: 'PENDING' })], `${LIST}/o1`)
    await screen.findByRole('heading', { name: 'Pedido PK-0001' })
    expect(within(detailPanel()).getAllByRole('button').map((b) => b.textContent)).toEqual(['Confirmar pedido', 'Cancelar pedido'])
  })

  it('tells staff that a delivery person takes a ready delivery order', async () => {
    await open('staff', [makeOrder(1, { status: 'READY', mode: 'DELIVERY' })], `${LIST}/o1`)
    await screen.findByRole('heading', { name: 'Pedido PK-0001' })
    expect(within(detailPanel()).getAllByRole('button').map((b) => b.textContent)).toEqual(['Cancelar pedido'])
    expect(screen.getByText(/repartidor debe aceptar/)).toBeInTheDocument()
  })

  it('offers nothing on a finished order', async () => {
    await open('admin', [makeOrder(1, { status: 'DELIVERED' })], `${LIST}/o1`)
    await screen.findByRole('heading', { name: 'Pedido PK-0001' })
    expect(within(detailPanel()).queryAllByRole('button')).toEqual([])
  })

  it('disables the buttons while a request is in flight', async () => {
    const user = userEvent.setup()
    const api = ordersGateway([makeOrder(1)])
    let release!: () => void
    const gate = new Promise<void>((resolve) => { release = resolve })
    server.use(
      sessionHandler('staff'),
      gateway.mutation('UpdateOrderStatus', async () => {
        await gate
        return HttpResponse.json({ data: { updateOrderStatus: { __typename: 'Order', id: 'o1', status: 'CONFIRMED', updatedAt: '2026-03-10T12:00:00.000Z' } } })
      }),
      ...api.handlers.filter((_, index) => index !== 2),
    )
    renderApp(`${LIST}/o1`)
    await user.click(await screen.findByRole('button', { name: 'Confirmar pedido' }))
    expect(button('Confirmar pedido')).toBeDisabled()
    expect(button('Cancelar pedido')).toBeDisabled()
    release()
    await waitFor(() => expect(button('Empezar a preparar')).toBeEnabled())
  })

  describe('cancel', () => {
    it('asks for confirmation and does nothing if the user keeps the order', async () => {
      const user = userEvent.setup()
      const { api } = await open('staff', [makeOrder(1)], `${LIST}/o1`)
      await user.click(await screen.findByRole('button', { name: 'Cancelar pedido' }))
      const dialog = screen.getByRole('alertdialog')
      expect(dialog).toHaveTextContent('¿Cancelar el pedido PK-0001?')
      await user.click(within(dialog).getByRole('button', { name: 'No, conservarlo' }))
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      expect(api.calls.cancels).toEqual([])
      expect(api.calls.updates).toEqual([])
    })

    it('calls cancelOrder once confirmed and reloads', async () => {
      const user = userEvent.setup()
      const { api } = await open('staff', [makeOrder(1)], `${LIST}/o1`)
      await user.click(await screen.findByRole('button', { name: 'Cancelar pedido' }))
      const listCalls = api.calls.list.length
      await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Sí, cancelar pedido' }))
      await waitFor(() => expect(api.calls.cancels).toEqual(['o1']))
      await waitFor(() => expect(within(detailPanel()).getByText('Cancelado')).toBeInTheDocument())
      await waitFor(() => expect(api.calls.list.length).toBeGreaterThan(listCalls))
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      expect(within(detailPanel()).queryAllByRole('button')).toEqual([])
    })
  })

  describe('errors', () => {
    it('says the status changed, and reloads the order, on INVALID_STATUS_TRANSITION', async () => {
      const user = userEvent.setup()
      const { api } = await open('staff', [makeOrder(1)], `${LIST}/o1`)
      await user.click(await screen.findByRole('button', { name: 'Confirmar pedido' }))
      // (the click above succeeded; now another person moved it on, and ours is stale)
      await screen.findByRole('button', { name: 'Empezar a preparar' })
      api.orders[0].status = 'READY'
      api.fail.next = { code: 'INVALID_STATUS_TRANSITION', extensions: { from: 'READY', to: 'PREPARING' } }
      const detailCalls = api.calls.detail.length
      const listCalls = api.calls.list.length
      await user.click(screen.getByRole('button', { name: 'Empezar a preparar' }))

      expect(await screen.findByRole('alert')).toHaveTextContent('El estado del pedido cambió mientras lo revisabas. Ya lo actualizamos.')
      await waitFor(() => expect(api.calls.detail.length).toBeGreaterThan(detailCalls))
      await waitFor(() => expect(api.calls.list.length).toBeGreaterThan(listCalls))
      await waitFor(() => expect(within(detailPanel()).getByText('Listo')).toBeInTheDocument())
      expect(button('Marcar como entregado')).toBeEnabled()
    })

    it.each([
      ['FORBIDDEN', { reason: 'STORE_NOT_ASSIGNED', storeId: 's9' }, 'Esa sucursal no está asignada a tu cuenta.'],
      ['FORBIDDEN', { reason: 'ORDER_STATUS_CHANGE_DENIED', status: 'CONFIRMED' }, 'No puedes pasar este pedido a ese estado.'],
      ['FORBIDDEN', {}, 'No tienes permiso para hacer esto.'],
      ['ORDER_ALREADY_IN_STATUS', { status: 'CONFIRMED' }, 'El pedido ya estaba en ese estado. Ya lo actualizamos.'],
      ['PICKUP_CANNOT_BE_DELIVERED', {}, 'Un pedido para recoger no puede salir a reparto.'],
      ['INSUFFICIENT_STOCK', { name: 'Arrachera', requested: 3, available: 1 }, 'No alcanza el stock de Arrachera: se piden 3 y hay 1.'],
      ['STORE_INACTIVE', { name: 'Centro' }, 'La sucursal Centro está desactivada.'],
      ['SOMETHING_NEW', {}, 'Algo salió mal. Intenta de nuevo.'],
    ])('shows %s %j as "%s", never the API message', async (code, extensions, text) => {
      const user = userEvent.setup()
      const { api } = await open('staff', [makeOrder(1)], `${LIST}/o1`)
      api.fail.next = { code, extensions }
      await user.click(await screen.findByRole('button', { name: 'Confirmar pedido' }))
      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent(text)
      expect(alert).not.toHaveTextContent('Mensaje interno del API')
      expect(button('Confirmar pedido')).toBeEnabled()
    })
  })
})

const gate = () => {
  let release!: () => void
  const wait = new Promise<void>((resolve) => { release = resolve })
  return { wait, release }
}
const code = (n: number) => `PK-${String(n).padStart(4, '0')}`
const pendingOrders = (count: number, status = 'PENDING') => Array.from({ length: count }, (_, index) => makeOrder(index + 1, { status }))
const noLoadMore = () => expect(screen.queryByRole('button', { name: 'Cargar más' })).not.toBeInTheDocument()

describe('mergePolled', () => {
  const row = (n: number, status = 'PENDING') => makeOrder(n, { status }) as unknown as OrderRow
  const ids = (rows: OrderRow[]) => rows.map((r) => r.id)
  const range = (from: number, to: number) => Array.from({ length: from - to + 1 }, (_, index) => row(from - index))

  it('makes a stream that fits in one page exactly that page and ends it', () => {
    const [stream] = mergePolled([{ status: 'PENDING', rows: [row(3), row(2), row(1)], hasMore: true }], [[row(4), row(2), row(1)]])
    expect(ids(stream.rows)).toEqual(['o4', 'o2', 'o1'])
    expect(stream.hasMore).toBe(false)
  })

  it('replaces by id, adds new rows on top, drops rows that left the page range and keeps rows deeper than it', () => {
    const loaded = range(40, 1)
    // The first page now holds 41 and 40..22 without 39 (it left the stream), plus one more row to show there is more.
    const page = [row(41), ...range(40, 18).filter((r) => r.id !== 'o39')].slice(0, PAGE_SIZE + 1)
    const [stream] = mergePolled([{ status: 'PENDING', rows: loaded, hasMore: true }], [page])
    const result = ids(stream.rows)
    expect(result.slice(0, 3)).toEqual(['o41', 'o40', 'o38'])
    expect(result).not.toContain('o39')
    expect(result.at(-1)).toBe('o1')
    expect(new Set(result).size).toBe(result.length)
    expect(stream.hasMore).toBe(true)
  })

  it('drops a row that moved to another stream even when it sits deeper than the page', () => {
    const pending: Stream = { status: 'PENDING', rows: range(40, 1), hasMore: true }
    const ready: Stream = { status: 'READY', rows: [], hasMore: false }
    const [pend, rdy] = mergePolled([pending, ready], [range(40, 19), [row(5, 'READY')]])
    expect(ids(pend.rows)).not.toContain('o5')
    expect(ids(rdy.rows)).toEqual(['o5'])
  })

  it('restarts at the page when the loaded rows no longer touch it, instead of leaving a gap', () => {
    const stream: Stream = { status: 'PENDING', rows: [row(5), row(4)], hasMore: false }
    const [result] = mergePolled([stream], [range(60, 39)])
    expect(result.rows).toHaveLength(PAGE_SIZE)
    expect(result.hasMore).toBe(true)
  })
})

describe('polling and loading overlap', () => {
  let hidden = false
  beforeEach(() => {
    hidden = false
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })
  afterEach(() => {
    vi.useRealTimers()
    // @ts-expect-error restoring jsdom's own property
    delete document.hidden
  })
  const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
  const fakeUser = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  /** Makes list requests wait for `release()` and then fall through to the in-memory API. */
  function hold() {
    const g = gate()
    const state = { requests: 0, holding: true }
    server.use(
      gateway.query('BranchOrders', async () => {
        state.requests += 1
        if (state.holding) await g.wait
      }),
    )
    return {
      state,
      release: () => {
        state.holding = false
        g.release()
      },
    }
  }

  it('skips a tick while the previous poll is pending and polls again once it ends', async () => {
    await open('staff', [makeOrder(1)], `${LIST}?status=PENDING`)
    await screen.findByText('PK-0001')
    const slow = hold()
    await tick(10_000)
    await waitFor(() => expect(slow.state.requests).toBe(1))
    await tick(50_000)
    expect(slow.state.requests).toBe(1)
    slow.release()
    await tick(0)
    await tick(10_000)
    await waitFor(() => expect(slow.state.requests).toBe(2))
  })

  it('makes no more requests after the page unmounts, even with one in flight', async () => {
    const { unmount } = await open('staff', [makeOrder(1)], `${LIST}?status=PENDING`)
    await screen.findByText('PK-0001')
    const slow = hold()
    await tick(10_000)
    await waitFor(() => expect(slow.state.requests).toBe(1))
    unmount()
    slow.release()
    await tick(120_000)
    expect(slow.state.requests).toBe(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('discards the result of a load that was in flight when the store changed, and clears "Actualizando"', async () => {
    const user = fakeUser()
    await open('admin', [makeOrder(1, { store: stores.norte }), makeOrder(2)])
    await screen.findByText('PK-0002')
    const g = gate()
    server.use(
      gateway.query('BranchOrders', async ({ variables }) => {
        if (variables.storeId !== undefined) return
        await g.wait
        return HttpResponse.json({ data: { orders: [makeOrder(99)] } } as never)
      }),
    )
    await user.click(screen.getByRole('button', { name: 'Actualizar' }))
    expect(await screen.findByRole('button', { name: 'Actualizando...' })).toBeDisabled()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Sucursal' }), 'Norte')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Actualizar' })).toBeEnabled())
    await waitFor(() => expect(numbers()).toEqual(['PK-0001']))
    g.release()
    await tick(1_000)
    expect(screen.queryByText('PK-0099')).not.toBeInTheDocument()
    expect(numbers()).toEqual(['PK-0001'])
  })

  it('makes no request after the screen unmounts mid-refresh', async () => {
    const user = fakeUser()
    const { unmount } = await open('staff', [makeOrder(1)], `${LIST}?status=PENDING`)
    await screen.findByText('PK-0001')
    const slow = hold()
    await user.click(screen.getByRole('button', { name: 'Actualizar' }))
    await waitFor(() => expect(slow.state.requests).toBe(1))
    unmount()
    slow.release()
    await tick(30_000)
    expect(slow.state.requests).toBe(1)
  })

  it('queues "Cargar más" behind a poll and builds on the rows the poll left, with no overlap', async () => {
    const user = fakeUser()
    const { api } = await open('staff', pendingOrders(45), `${LIST}?status=PENDING`)
    await screen.findByText('PK-0045')
    const slow = hold()
    await tick(10_000)
    await waitFor(() => expect(slow.state.requests).toBe(1))
    const before = api.calls.list.length

    await user.click(screen.getByRole('button', { name: 'Cargar más' }))
    expect(screen.getByRole('button', { name: 'Cargando...' })).toBeDisabled()
    expect(slow.state.requests).toBe(1)
    api.orders.push(makeOrder(46))
    slow.release()

    await waitFor(() => expect(numbers()).toHaveLength(41))
    expect(numbers()).toEqual(Array.from({ length: 41 }, (_, index) => code(46 - index)))
    expect(api.calls.list.slice(before).map((vars) => [vars.offset, vars.limit])).toEqual([[0, 21], [21, 21]])
  })

  it('keeps "Cargar más" away once the list is exhausted, through every poll', async () => {
    const { api } = await open('staff', pendingOrders(20), `${LIST}?status=PENDING`)
    await screen.findByText('PK-0020')
    noLoadMore()
    for (let round = 1; round <= 3; round += 1) {
      const before = api.calls.list.length
      await tick(10_000)
      await waitFor(() => expect(api.calls.list.length).toBeGreaterThan(before))
      noLoadMore()
    }
    api.orders.push(makeOrder(21))
    await tick(10_000)
    await screen.findByText('PK-0021')
    expect(numbers()).toHaveLength(21)
    noLoadMore()
  })

  it('polls only the first page, folds it in, and leaves deeper pages to an explicit refresh', async () => {
    const user = fakeUser()
    const { api } = await open('staff', pendingOrders(45), `${LIST}?status=PENDING`)
    await screen.findByText('PK-0045')
    await user.click(screen.getByRole('button', { name: 'Cargar más' }))
    await waitFor(() => expect(numbers()).toHaveLength(40))

    api.calls.list.length = 0
    api.orders[39].status = 'CONFIRMED' // o40: inside the first page
    api.orders[24].status = 'CONFIRMED' // o25: deeper than the first page
    api.orders.push(makeOrder(46))
    await tick(10_000)
    await screen.findByText('PK-0046')
    expect(api.calls.list.length).toBeGreaterThan(0)
    expect(api.calls.list.every((vars) => vars.offset === 0 && vars.limit === 21)).toBe(true)
    expect(screen.queryByText('PK-0040')).not.toBeInTheDocument()
    expect(screen.getByText('PK-0025')).toBeInTheDocument()
    expect(numbers().slice(0, 3)).toEqual(['PK-0046', 'PK-0045', 'PK-0044'])
    expect(new Set(numbers()).size).toBe(numbers().length)

    api.calls.list.length = 0
    await user.click(screen.getByRole('button', { name: 'Actualizar' }))
    await waitFor(() => expect(screen.queryByText('PK-0025')).not.toBeInTheDocument())
    expect(Math.max(...api.calls.list.map((vars) => Number(vars.limit)))).toBeGreaterThan(21)
  })

  it('refreshes the list when the open order changed on the server, which reaches a row the poll does not', async () => {
    const user = fakeUser()
    const { api } = await open('staff', pendingOrders(30), `${LIST}/o5?status=PENDING`)
    await screen.findByText('PK-0030')
    await user.click(screen.getByRole('button', { name: 'Cargar más' }))
    await waitFor(() => expect(numbers()).toHaveLength(30))
    expect(screen.getByRole('link', { name: 'PK-0005' })).toBeInTheDocument()

    api.orders[4].status = 'CONFIRMED' // another person confirms the order we are looking at
    await tick(10_000)
    await waitFor(() => expect(screen.queryByRole('link', { name: 'PK-0005' })).not.toBeInTheDocument())
    expect(within(detailPanel()).getByText('Confirmado')).toBeInTheDocument()
  })

  it('does not let a detail read that started before a status change overwrite the new status', async () => {
    const user = fakeUser()
    const { api } = await open('staff', [makeOrder(1)], `${LIST}/o1`)
    await screen.findByRole('heading', { name: 'Pedido PK-0001' })
    const g = gate()
    let reads = 0
    let holding = true
    server.use(
      gateway.query('BranchOrder', async () => {
        if (!holding) return
        reads += 1
        const stale = structuredClone(api.orders[0])
        await g.wait
        return HttpResponse.json({ data: { order: stale } } as never)
      }),
    )
    await tick(10_000)
    await waitFor(() => expect(reads).toBe(1))
    await user.click(screen.getByRole('button', { name: 'Confirmar pedido' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Empezar a preparar' })).toBeEnabled())
    holding = false
    g.release()
    await tick(1_000)
    expect(within(detailPanel()).getByText('Confirmado')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Empezar a preparar' })).toBeInTheDocument()
  })

  it('skips a detail tick while the previous read is pending', async () => {
    await open('staff', [makeOrder(1)], `${LIST}/o1`)
    await screen.findByRole('heading', { name: 'Pedido PK-0001' })
    const g = gate()
    let reads = 0
    server.use(gateway.query('BranchOrder', async () => { reads += 1; await g.wait }))
    await tick(10_000)
    await waitFor(() => expect(reads).toBe(1))
    await tick(50_000)
    expect(reads).toBe(1)
    g.release()
  })
})

describe('mode filter with an empty page', () => {
  const offsets = (api: ReturnType<typeof ordersGateway>) => api.calls.list.map((vars) => vars.offset)

  it('loads more pages on its own until an order of the mode shows up', async () => {
    // Orders 6..50 are pickup (the newest); the delivery ones, 1..5, are on the third page.
    const orders = Array.from({ length: 50 }, (_, index) => makeOrder(index + 1, { mode: index < 5 ? 'DELIVERY' : 'PICKUP' }))
    const { api } = await open('staff', orders, `${LIST}?status=PENDING&mode=DELIVERY`)
    await waitFor(() => expect(numbers()).toEqual(['PK-0005', 'PK-0004', 'PK-0003', 'PK-0002', 'PK-0001']))
    expect(offsets(api)).toEqual([0, 20, 40])
    expect(screen.queryByText(/Ningún pedido cargado/)).not.toBeInTheDocument()
  })

  it('stops after a few pages, explains it next to "Cargar más", and goes on when the user asks', async () => {
    const user = userEvent.setup()
    const orders = Array.from({ length: 100 }, (_, index) => makeOrder(index + 1, { mode: index < 5 ? 'DELIVERY' : 'PICKUP' }))
    const { api } = await open('staff', orders, `${LIST}?status=PENDING&mode=DELIVERY`)
    // The first load and the three automatic pages, in order; the hint comes once the last one has landed.
    await waitFor(() => expect(offsets(api)).toEqual([0, 20, 40, 60]))
    expect(await screen.findByText(/Ningún pedido cargado coincide con esta modalidad/)).toBeInTheDocument()
    expect(screen.getByText('No hay pedidos con estos filtros.')).toBeInTheDocument()
    await new Promise((resolve) => setTimeout(resolve, 150))
    expect(offsets(api)).toHaveLength(4)

    await user.click(screen.getByRole('button', { name: 'Cargar más' }))
    await waitFor(() => expect(numbers()).toHaveLength(5))
    expect(screen.queryByText(/Ningún pedido cargado/)).not.toBeInTheDocument()
  })

  it('does not auto-load when the mode filter is off', async () => {
    const { api } = await open('staff', pendingOrders(50), `${LIST}?status=PENDING`)
    await screen.findByText('PK-0050')
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(offsets(api)).toEqual([0])
  })
})

describe('accessibility and text', () => {
  it('names the table, labels the status group, and does not announce the updated-ago note', async () => {
    await open('staff', [makeOrder(1, { mode: 'DELIVERY' })])
    await screen.findByRole('row', { name: /PK-0001/ })
    expect(screen.getByRole('table', { name: 'Pedidos' })).toBeInTheDocument()
    expect(statusGroup()).toBeInTheDocument()
    const updated = await screen.findByText(/Actualizado/)
    expect(updated).not.toHaveAttribute('role')
    expect(updated.closest('[aria-live]')).toBeNull()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('hides the separators from assistive tech and takes the signs from the translations', async () => {
    const line = productLine('Arrachera', 2, 100, { discountPercent: 10, lineDiscount: 20, lineTotal: 180 })
    await open('staff', [makeOrder(7, { items: [line], discountTotal: 20 })], `${LIST}/o7`)
    const panel = within(await screen.findByRole('complementary', { name: 'Detalle del pedido' }))
    await panel.findByRole('heading', { name: 'Pedido PK-0007' })
    const hidden = [...detailPanel().querySelectorAll('[aria-hidden="true"]')].map((node) => node.textContent)
    expect(hidden.filter((text) => text === '·')).toHaveLength(2)
    expect(panel.getByText(`−${formatMoney(20, 'es')}`)).toBeInTheDocument()
  })
})

describe('cancel dialog focus', () => {
  const openDialog = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(await screen.findByRole('button', { name: 'Cancelar pedido' }))
    return screen.getByRole('alertdialog')
  }

  it('moves focus into the dialog, closes on Escape and returns focus to "Cancelar pedido"', async () => {
    const user = userEvent.setup()
    await open('staff', [makeOrder(1)], `${LIST}/o1`)
    const dialog = await openDialog(user)
    expect(within(dialog).getByRole('button', { name: 'No, conservarlo' })).toHaveFocus()
    // Escape: the browser turns it into a `cancel` event of the modal dialog.
    fireEvent(dialog, new Event('cancel', { cancelable: true }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancelar pedido' })).toHaveFocus()
  })

  it('returns focus to "Cancelar pedido" when the user keeps the order', async () => {
    const user = userEvent.setup()
    await open('staff', [makeOrder(1)], `${LIST}/o1`)
    const dialog = await openDialog(user)
    await user.click(within(dialog).getByRole('button', { name: 'No, conservarlo' }))
    expect(screen.getByRole('button', { name: 'Cancelar pedido' })).toHaveFocus()
  })

  it('moves focus to the order heading once the cancellation is done', async () => {
    const user = userEvent.setup()
    const { api } = await open('staff', [makeOrder(1)], `${LIST}/o1`)
    const dialog = await openDialog(user)
    await user.click(within(dialog).getByRole('button', { name: 'Sí, cancelar pedido' }))
    await waitFor(() => expect(api.calls.cancels).toEqual(['o1']))
    await waitFor(() => expect(within(detailPanel()).getByText('Cancelado')).toBeInTheDocument())
    expect(within(detailPanel()).getByRole('heading', { name: 'Pedido PK-0001' })).toHaveFocus()
  })
})

describe('actions by permission', () => {
  // The orders screen itself needs `orders:prepare`, so a deliver-only user is rendered into the detail directly.
  function detailFor(access: typeof deliveryAccess, order: FakeOrder) {
    const api = ordersGateway([order])
    server.use(...api.handlers)
    const client = createApolloClient('http://localhost:4000/')
    const auth = { status: 'signedIn', user: deliveryUser, access, menu: [] } as unknown as AuthContextValue
    return render(
      <ApolloProvider client={client}>
        <MemoryRouter>
          <AuthContext.Provider value={auth}>
            <OrderDetail id={order.id} search="" asPage={false} onChanged={() => undefined} />
          </AuthContext.Provider>
        </MemoryRouter>
      </ApolloProvider>,
    )
  }
  const readyDelivery = () => makeOrder(1, { status: 'READY', mode: 'DELIVERY' })
  const buttons = () => screen.queryAllByRole('button').map((b) => b.textContent)

  it('does not let a deliver-only user start an unassigned delivery and explains that the driver must accept it', async () => {
    detailFor(deliveryAccess, readyDelivery())
    await screen.findByRole('heading', { name: 'Pedido PK-0001' })
    expect(buttons()).toEqual([])
    expect(screen.getByText(/repartidor debe aceptar/)).toBeInTheDocument()
  })

  it('offers a user who can only prepare just "Cancelar pedido" and the awaiting-delivery hint on that order', async () => {
    detailFor(staffAccess, readyDelivery())
    await screen.findByRole('heading', { name: 'Pedido PK-0001' })
    expect(buttons()).toEqual(['Cancelar pedido'])
    expect(screen.getByText(/repartidor debe aceptar/)).toBeInTheDocument()
  })

  it('does not offer a direct READY to IN_DELIVERY update to an admin', async () => {
    await open('admin', [makeOrder(1, { status: 'READY', mode: 'DELIVERY' })], `${LIST}/o1`)
    await screen.findByRole('heading', { name: 'Pedido PK-0001' })
    expect(within(detailPanel()).getAllByRole('button').map((button) => button.textContent)).toEqual(['Cancelar pedido'])
    expect(screen.getByText(/repartidor debe aceptar/)).toBeInTheDocument()
  })

  it('offers a deliver-only user nothing on a pending order', async () => {
    detailFor(deliveryAccess, makeOrder(1))
    await screen.findByRole('heading', { name: 'Pedido PK-0001' })
    expect(buttons()).toEqual([])
  })
})

describe('action errors', () => {
  it('keeps the error, so the message follows a language switch, and shows markup in a value as plain text', async () => {
    const user = userEvent.setup()
    const { api } = await open('staff', [makeOrder(1)], `${LIST}/o1`)
    api.fail.next = { code: 'INSUFFICIENT_STOCK', extensions: { name: '<b>Arrachera</b>', requested: 3, available: 1, lng: 'en', count: 2 } }
    await user.click(await screen.findByRole('button', { name: 'Confirmar pedido' }))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('No alcanza el stock de <b>Arrachera</b>: se piden 3 y hay 1.')
    expect(alert.querySelector('b')).toBeNull()
    await act(() => i18n.changeLanguage('en'))
    expect(screen.getByRole('alert')).toHaveTextContent('Not enough stock of <b>Arrachera</b>: 3 requested and 1 available.')
  })
})

describe('relative times', () => {
  beforeEach(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })
  afterEach(() => {
    vi.useRealTimers()
    // @ts-expect-error restoring jsdom's own property
    delete document.hidden
  })
  const tick = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

  it('reads the "updated" note as past, never "dentro de"', async () => {
    await open('staff', [makeOrder(1)])
    const note = await screen.findByText(/Actualizado/)
    expect(note.textContent).not.toMatch(/dentro de/)
    expect(note.textContent).toMatch(/Actualizado (ahora|hace)/)
    await tick(20_000)
    expect(screen.getByText(/Actualizado/).textContent).toMatch(/Actualizado (ahora|hace \d+ segundos)/)
  })

  it('keeps the placed time of an open order moving, on the same slow tick as the list', async () => {
    const createdAt = new Date(Date.now() - 5_000).toISOString()
    await open('staff', [makeOrder(1, { createdAt })], `${LIST}/o1`)
    const time = () => detailPanel().querySelector('time') as HTMLTimeElement
    await waitFor(() => expect(time().textContent).toMatch(/^hace [5-9] segundos$/))
    await tick(20_000)
    await waitFor(() => expect(time().textContent).toMatch(/^hace 2\d segundos$/))
  })
})

describe('actions: no stale buttons', () => {
  const gated = (status: string, kind: 'UpdateOrderStatus' | 'CancelOrder') => {
    const api = ordersGateway([makeOrder(1, { status: 'PENDING' })])
    let release!: () => void
    const gate = new Promise<void>((resolve) => { release = resolve })
    const field = kind === 'CancelOrder' ? 'cancelOrder' : 'updateOrderStatus'
    server.use(
      sessionHandler('staff'),
      gateway.mutation(kind, async () => {
        await gate
        return HttpResponse.json({ data: { [field]: { __typename: 'Order', id: 'o1', status, updatedAt: '2026-03-10T12:00:00.000Z' } } })
      }),
      ...api.handlers.filter((_, index) => index < 2),
    )
    return release
  }

  it('shows the next actions as soon as a status change succeeds, with the old one gone', async () => {
    const user = userEvent.setup()
    const release = gated('CONFIRMED', 'UpdateOrderStatus')
    renderApp(`${LIST}/o1`)
    await user.click(await screen.findByRole('button', { name: 'Confirmar pedido' }))
    release()
    expect(await screen.findByRole('button', { name: 'Empezar a preparar' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: 'Confirmar pedido' })).not.toBeInTheDocument()
    expect(within(detailPanel()).getByText('Confirmado')).toBeInTheDocument()
  })

  it('keeps the confirmation up while cancelling, then shows no actions, never the old buttons', async () => {
    const user = userEvent.setup()
    const release = gated('CANCELLED', 'CancelOrder')
    renderApp(`${LIST}/o1`)
    await user.click(await screen.findByRole('button', { name: 'Cancelar pedido' }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Sí, cancelar pedido' }))
    expect(screen.getByRole('alertdialog')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Confirmar pedido' })).not.toBeInTheDocument()
    release()
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(within(detailPanel()).queryAllByRole('button')).toEqual([])
    expect(within(detailPanel()).getByText('Cancelado')).toBeInTheDocument()
  })
})
