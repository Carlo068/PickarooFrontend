import type { PaymentChoice } from './PaymentMethodSelector'

const DRAFT_KEY = 'pickaroo.cartDraft'

/** The shopper's checkout choices. Never the quote, the idempotency key or anything about a payment. */
export interface CartDraft {
  mode: 'PICKUP' | 'DELIVERY'
  addressId: string
  payment: PaymentChoice
}

/** The choices saved in this tab by this user, or undefined when there are none (or they are not valid). */
export function readCartDraft(userId: string): CartDraft | undefined {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(DRAFT_KEY) ?? 'null') as Record<string, unknown> | null
    if (!saved || saved.userId !== userId) return undefined
    const { mode, addressId, payment } = saved
    if ((mode !== 'PICKUP' && mode !== 'DELIVERY') || typeof addressId !== 'string' || (payment !== 'CASH' && payment !== 'CARD')) return undefined
    return { mode, addressId, payment }
  } catch {
    return undefined
  }
}

export function writeCartDraft(userId: string, { mode, addressId, payment }: CartDraft): void {
  try {
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ userId, mode, addressId, payment }))
  } catch {
    // Storage unavailable: the choices last as long as the page.
  }
}

export function clearCartDraft(): void {
  try {
    window.sessionStorage.removeItem(DRAFT_KEY)
  } catch {
    // Storage unavailable: nothing to clear.
  }
}

/** Forgets the choices another user left in this tab. */
export function dropForeignCartDraft(userId: string): void {
  if (!readCartDraft(userId)) clearCartDraft()
}
