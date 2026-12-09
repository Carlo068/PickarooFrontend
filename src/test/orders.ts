import { HttpResponse } from 'msw'
import { errorResponse } from './auth'
import { gateway } from './fixtures'

// msw types a response per operation; a JSON body of any shape is valid for all of them.
const reply = (body: unknown) => HttpResponse.json(body as Record<string, unknown>) as unknown as HttpResponse<undefined>

const NOW = Date.parse('2026-03-10T12:00:00.000Z')

export const stores = {
  centro: { __typename: 'Store', id: 's1', name: 'Centro' },
  norte: { __typename: 'Store', id: 's2', name: 'Norte' },
  sur: { __typename: 'Store', id: 's3', name: 'Sur' },
}

export interface FakeOrder {
  __typename: 'Order'
  id: string
  number: string
  status: string
  mode: string
  createdAt: string
  updatedAt: string
  subtotal: number
  discountTotal: number
  deliveryFee: number
  total: number
  paymentMethod: string
  paymentStatus: string
  notes: string | null
  user: { __typename: string; id: string; name: string; email: string }
  store: { __typename: string; id: string; name: string }
  deliveryAddress: { __typename: string; street: string; city: string; state: string | null; zipCode: string | null } | null
  items: Record<string, unknown>[]
}

export const productLine = (name: string, quantity: number, unitPrice: number, extra: Record<string, unknown> = {}) => ({
  __typename: 'OrderItem',
  type: 'PRODUCT',
  name,
  unit: 'KG',
  quantity,
  unitPrice,
  discountPercent: 0,
  lineDiscount: 0,
  lineTotal: quantity * unitPrice,
  contents: [],
  ...extra,
})

/** Order number `n`: the higher `n`, the newer (one minute apart), so lists come back newest first like the API's. */
export function makeOrder(n: number, overrides: Partial<FakeOrder> = {}): FakeOrder {
  const createdAt = new Date(NOW - (1000 - n) * 60_000).toISOString()
  return {
    __typename: 'Order',
    id: `o${n}`,
    number: `PK-${String(n).padStart(4, '0')}`,
    status: 'PENDING',
    mode: 'PICKUP',
    createdAt,
    updatedAt: createdAt,
    subtotal: 200,
    discountTotal: 0,
    deliveryFee: 0,
    total: 200,
    paymentMethod: 'CASH',
    paymentStatus: 'NOT_REQUIRED',
    notes: null,
    user: { __typename: 'User', id: 'c1', name: `Cliente ${n}`, email: `cliente${n}@demo.mx` },
    store: stores.centro,
    deliveryAddress: null,
    items: [productLine('Arrachera', 2, 100)],
    ...overrides,
  }
}

export const deliveryAddress = { __typename: 'Location', street: 'Calle Sol 12', city: 'Chihuahua', state: 'Chihuahua', zipCode: '31000' }

/**
 * An in-memory orders API behind the gateway: filters by store and status, pages with limit/offset newest first,
 * answers `order(id)` and applies the status mutations. `calls` records what the client asked for.
 */
export function ordersGateway(initial: FakeOrder[]) {
  const orders = [...initial]
  const calls = {
    list: [] as Record<string, unknown>[],
    detail: [] as string[],
    updates: [] as { id: string; status: string }[],
    cancels: [] as string[],
  }
  /** Set to make the next status mutation fail with this API code. */
  const fail: { next: { code: string; extensions?: Record<string, unknown> } | null } = { next: null }

  const find = (id: string) => orders.find((order) => order.id === id)
  function change(id: string, status: string) {
    const order = find(id)
    if (!order) return errorResponse('NOT_FOUND', { entity: 'ORDER', id })
    if (fail.next) {
      const { code, extensions } = fail.next
      fail.next = null
      return errorResponse(code, extensions)
    }
    if (order.status === status) return errorResponse('ORDER_ALREADY_IN_STATUS', { status })
    order.status = status
    order.updatedAt = new Date().toISOString()
    return reply({ data: { updateOrderStatus: order, cancelOrder: order } })
  }

  const handlers = [
    gateway.query('BranchOrders', ({ variables }) => {
      calls.list.push(variables)
      const { storeId, status, limit = 20, offset = 0 } = variables as { storeId?: string; status?: string; limit?: number; offset?: number }
      const rows = orders
        .filter((order) => (!storeId || order.store.id === storeId) && (!status || order.status === status))
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .slice(offset, offset + limit)
      return reply({ data: { orders: rows } })
    }),
    gateway.query('BranchOrder', ({ variables }) => {
      const id = String(variables.id)
      calls.detail.push(id)
      const order = find(id)
      return order ? reply({ data: { order } }) : errorResponse('NOT_FOUND', { entity: 'ORDER', id })
    }),
    gateway.mutation('UpdateOrderStatus', ({ variables }) => {
      calls.updates.push({ id: String(variables.id), status: String(variables.status) })
      return change(String(variables.id), String(variables.status))
    }),
    gateway.mutation('CancelOrder', ({ variables }) => {
      calls.cancels.push(String(variables.id))
      return change(String(variables.id), 'CANCELLED')
    }),
  ]
  return { orders, calls, fail, handlers }
}
