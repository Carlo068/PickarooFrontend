import type { OrderMode, OrderStatus } from '../../gql/graphql'

/** Every status, in the order of the order's life. */
export const ORDER_STATUSES: readonly OrderStatus[] = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'IN_DELIVERY', 'DELIVERED', 'CANCELLED']

/** The statuses of orders still being worked on. */
export const ACTIVE_STATUSES: readonly OrderStatus[] = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'IN_DELIVERY']

export const PREPARE_PERMISSION = 'orders:prepare'
export const DELIVER_PERMISSION = 'orders:deliver'

/** A button the order detail may offer: move to a status, or cancel (which asks for confirmation). */
export type OrderAction = { kind: 'status'; to: OrderStatus } | { kind: 'cancel' }

interface OrderLike {
  status: OrderStatus
  mode: OrderMode
}

/**
 * The actions the user may offer on an order: the next steps of PickarooAPI README section 6 ("Estados permitidos" and the
 * `canChangeOrderStatus` table), limited to what the user's permissions allow. The API stays the authority; this only
 * keeps the buttons honest.
 *
 * - PENDING -> CONFIRMED -> PREPARING -> READY need `orders:prepare`.
 * - READY -> DELIVERED (pickup) needs `orders:prepare`.
 * - Delivery start is not a generic status update: a delivery person must atomically accept the READY order, which assigns the driver and starts the route.
 * - IN_DELIVERY -> DELIVERED needs `orders:deliver`.
 * - A pickup order never goes out for delivery.
 * - Cancel (any non-final status) needs `orders:prepare`; DELIVERED and CANCELLED are final.
 */
export function availableActions(order: OrderLike, permissions: readonly string[]): OrderAction[] {
  const canPrepare = permissions.includes(PREPARE_PERMISSION)
  const next = (to: OrderStatus, allowed: boolean): OrderAction[] => (allowed ? [{ kind: 'status', to }] : [])
  const cancel: OrderAction[] = canPrepare ? [{ kind: 'cancel' }] : []

  switch (order.status) {
    case 'PENDING':
      return [...next('CONFIRMED', canPrepare), ...cancel]
    case 'CONFIRMED':
      return [...next('PREPARING', canPrepare), ...cancel]
    case 'PREPARING':
      return [...next('READY', canPrepare), ...cancel]
    case 'READY':
      return [
        ...(order.mode === 'PICKUP' ? next('DELIVERED', canPrepare) : []),
        ...cancel,
      ]
    case 'IN_DELIVERY':
      return [...next('DELIVERED', permissions.includes(DELIVER_PERMISSION) && order.mode === 'DELIVERY'), ...cancel]
    default:
      return []
  }
}
