import { describe, expect, it } from 'vitest'
import type { OrderMode, OrderStatus } from '../../gql/graphql'
import { ACTIVE_STATUSES, ORDER_STATUSES, availableActions } from './transitions'

const NONE: string[] = []
const PREPARE = ['orders:prepare']
const DELIVER = ['orders:deliver']
const BOTH = ['orders:prepare', 'orders:deliver']
const PERMISSION_SETS: Record<string, string[]> = { none: NONE, prepare: PREPARE, deliver: DELIVER, both: BOTH }

type Expected = Record<keyof typeof PERMISSION_SETS, string[]>
const nothing: Expected = { none: [], prepare: [], deliver: [], both: [] }

/** The buttons offered, as `to` for a status move and `cancel` for the cancel button, per permission set. */
const EXPECTED: Record<OrderStatus, Record<OrderMode, Expected>> = (() => {
  const both = (e: Expected) => ({ PICKUP: e, DELIVERY: e })
  return {
    PENDING: both({ none: [], prepare: ['CONFIRMED', 'cancel'], deliver: [], both: ['CONFIRMED', 'cancel'] }),
    CONFIRMED: both({ none: [], prepare: ['PREPARING', 'cancel'], deliver: [], both: ['PREPARING', 'cancel'] }),
    PREPARING: both({ none: [], prepare: ['READY', 'cancel'], deliver: [], both: ['READY', 'cancel'] }),
    READY: {
      PICKUP: { none: [], prepare: ['DELIVERED', 'cancel'], deliver: [], both: ['DELIVERED', 'cancel'] },
      DELIVERY: { none: [], prepare: ['cancel'], deliver: [], both: ['cancel'] },
    },
    IN_DELIVERY: {
      // A pickup order never goes out for delivery; this state only exists for delivery orders.
      PICKUP: { none: [], prepare: ['cancel'], deliver: [], both: ['cancel'] },
      DELIVERY: { none: [], prepare: ['cancel'], deliver: ['DELIVERED'], both: ['DELIVERED', 'cancel'] },
    },
    DELIVERED: both(nothing),
    CANCELLED: both(nothing),
  }
})()

const label = (action: ReturnType<typeof availableActions>[number]) => (action.kind === 'cancel' ? 'cancel' : action.to)

describe('availableActions', () => {
  const cases = ORDER_STATUSES.flatMap((status) =>
    (['PICKUP', 'DELIVERY'] as const).flatMap((mode) =>
      Object.keys(PERMISSION_SETS).map((set) => [status, mode, set] as const),
    ),
  )

  it('covers every status, mode and permission combination', () => {
    expect(cases).toHaveLength(7 * 2 * 4)
  })

  it.each(cases)('%s %s with %s permissions', (status, mode, set) => {
    const actions = availableActions({ status, mode }, PERMISSION_SETS[set])
    expect(actions.map(label)).toEqual(EXPECTED[status][mode][set])
  })

  it('never offers a transition the API forbids', () => {
    const allowed: Record<OrderStatus, string[]> = {
      PENDING: ['CONFIRMED'],
      CONFIRMED: ['PREPARING'],
      PREPARING: ['READY'],
      READY: ['DELIVERED'],
      IN_DELIVERY: ['DELIVERED'],
      DELIVERED: [],
      CANCELLED: [],
    }
    for (const [status, mode, set] of cases) {
      for (const action of availableActions({ status, mode }, PERMISSION_SETS[set])) {
        if (action.kind === 'status') expect(allowed[status]).toContain(action.to)
      }
    }
  })

  it('never offers delivery for a pickup order', () => {
    for (const status of ORDER_STATUSES) {
      const to = availableActions({ status, mode: 'PICKUP' }, BOTH).flatMap((a) => (a.kind === 'status' ? [a.to] : []))
      expect(to).not.toContain('IN_DELIVERY')
    }
  })

  it('never starts a delivery through a generic status update; the driver must accept it', () => {
    for (const permissions of Object.values(PERMISSION_SETS)) {
      const to = availableActions({ status: 'READY', mode: 'DELIVERY' }, permissions)
        .flatMap((action) => (action.kind === 'status' ? [action.to] : []))
      expect(to).not.toContain('IN_DELIVERY')
    }
  })

  it('offers nothing on a final status, with every permission', () => {
    for (const status of ['DELIVERED', 'CANCELLED'] as const) {
      expect(availableActions({ status, mode: 'DELIVERY' }, BOTH)).toEqual([])
    }
  })
})

describe('status lists', () => {
  it('has the five open statuses as the active ones', () => {
    expect(ACTIVE_STATUSES).toEqual(['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'IN_DELIVERY'])
    expect(ORDER_STATUSES).toHaveLength(7)
  })
})
