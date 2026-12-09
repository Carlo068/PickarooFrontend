import { useApolloClient, useQuery } from '@apollo/client/react'
import { useEffect, useRef, useState } from 'react'
import { errorExtensions, hasErrorCode } from '../graphql/errors'
import { externalUrl, redirectToExternal } from '../payments/redirect'
import { clearCartDraft, readCartDraft, writeCartDraft } from './draft'
import type { CartDraft } from './draft'
import type { PaymentChoice } from './PaymentMethodSelector'
import { useFragment } from '../gql'
import type { ShopperCartQuery } from '../gql/graphql'
import { AddProduct, AddShoppingList, CartDetails, ChangeQuantity, ClearCart, ReadCart, RemoveLine, CheckoutCart, ReviewCart } from './operations'

export type CartItemId = { productId?: string | null; packageId?: string | null }
type Snapshot = ShopperCartQuery['cart']
function cartIsReady(data: { quoteError: string | null; unavailable: unknown[]; quote: { quoteId: string | null } | null }): boolean {
  return !!data?.quote?.quoteId && !data.unavailable.length && !data.quoteError
}

/** `draftOwner`: the user whose checkout choices are kept for this tab (the cart page); without it nothing is stored. */
export function useShopperCart(signedIn: boolean, draftOwner?: string) {
  const client = useApolloClient()
  const query = useQuery(ReadCart, {
    skip: !signedIn,
    fetchPolicy: 'no-cache',
    context: { queryDeduplication: false },
  })
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [failure, setFailure] = useState<Error>()
  const [pending, setPending] = useState(false)
  const [reviewed, setReviewed] = useState(false)
  const [draft] = useState(() => draftOwner ? readCartDraft(draftOwner) : undefined)
  const [mode, setMode] = useState<'PICKUP' | 'DELIVERY'>(draft?.mode ?? 'PICKUP')
  const [addressId, setAddressId] = useState(draft?.addressId ?? '')
  const [checkoutError, setCheckoutError] = useState<Error>()
  const [completedOrder, setCompletedOrder] = useState<{ id: string; number: string; total: number; awaitingPayment?: boolean }>()
  const [chosenPayment, setChosenPayment] = useState<PaymentChoice>(draft?.payment ?? 'CASH')
  const [redirecting, setRedirecting] = useState(false)
  const idempotencyKey = useRef(crypto.randomUUID())
  // What the current key was issued for (mode, address, quote, method): another purchase needs another key.
  const keyScope = useRef('')
  const newKey = () => { idempotencyKey.current = crypto.randomUUID() }

  // Coming back to the page (the browser's Back from Stripe, possibly from the back/forward cache) ends the redirect.
  useEffect(() => {
    const back = (event: PageTransitionEvent) => { if (event.persisted) setRedirecting(false) }
    const visible = () => { if (!document.hidden) setRedirecting(false) }
    window.addEventListener('pageshow', back)
    document.addEventListener('visibilitychange', visible)
    return () => {
      window.removeEventListener('pageshow', back)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [])
  const lock = useRef(false)
  const cart = useFragment(CartDetails, snapshot ?? query.data?.cart)
  // Card only counts while the store takes it; if that changes under the shopper the choice falls back to cash.
  const paymentMethod: PaymentChoice = chosenPayment === 'CARD' && cart?.store?.acceptsCardPayments ? 'CARD' : 'CASH'

  function saveDraft(change: Partial<CartDraft>) {
    if (draftOwner) writeCartDraft(draftOwner, { mode, addressId, payment: chosenPayment, ...change })
  }

  async function update(operation: () => Promise<Snapshot | undefined | null>) {
    if (!signedIn || lock.current || query.loading) return
    lock.current = true
    setPending(true)
    setReviewed(false)
    setCompletedOrder(undefined)
    setFailure(undefined)
    // The cart's contents may change: the order of an earlier card checkout (old items, old total) must not be replayed.
    newKey()
    try {
      const result = await operation()
      if (!result) throw new Error('Missing cart response')
      setSnapshot(result)
      return result
    } catch (error) {
      setFailure(error instanceof Error ? error : new Error('Cart update failed'))
    } finally {
      lock.current = false
      setPending(false)
    }
  }

  async function readCurrent() {
    return (await client.query({
      query: ReadCart, variables: { mode }, fetchPolicy: 'no-cache', context: { queryDeduplication: false },
    })).data?.cart
  }

  return {
    cart, reviewed, mode, addressId, checkoutError, completedOrder, paymentMethod, redirecting,
    // A new method is a different purchase, so it gets its own idempotency key.
    setPaymentMethod(value: PaymentChoice) { setChosenPayment(value); saveDraft({ payment: value }); newKey(); setCheckoutError(undefined) },
    setAddressId(value: string) { setAddressId(value); saveDraft({ addressId: value }) },
    setMode(value: 'PICKUP' | 'DELIVERY') { setMode(value); saveDraft({ mode: value }); newKey(); setReviewed(false); setCheckoutError(undefined); setCompletedOrder(undefined) }, busy: query.loading || pending, error: failure ?? (snapshot ? undefined : query.error),
    retry: () => update(readCurrent),
    async review() {
      let ready = false
      const result = await update(async () => {
        const current = await client.query({ query: ReviewCart, variables: { mode }, fetchPolicy: 'no-cache', context: { queryDeduplication: false } })
        ready = !!current.data?.cart && cartIsReady(current.data.cart)
        return readCurrent()
      })
      if (result) setReviewed(ready)
    },
    async checkout(addressId?: string) {
      if (!cart?.quote?.quoteId || !reviewed || lock.current) return
      lock.current = true
      setPending(true)
      setCheckoutError(undefined)
      const scope = [mode, mode === 'DELIVERY' ? addressId : '', cart.quote.quoteId, paymentMethod].join('|')
      if (keyScope.current && keyScope.current !== scope) newKey()
      keyScope.current = scope
      try {
        const { data } = await client.mutate({
          mutation: CheckoutCart,
          variables: { input: {
            mode, storeId: cart.store?.id, addressId: mode === 'DELIVERY' ? addressId : undefined, quoteId: cart.quote.quoteId, idempotencyKey: idempotencyKey.current,
            paymentMethod, ...(paymentMethod === 'CARD' ? { cardFlow: 'HOSTED_CHECKOUT' as const } : {}),
          } },
          fetchPolicy: 'no-cache',
        })
        if (!data?.checkoutCart) throw new Error('Checkout returned no order')
        if (paymentMethod === 'CARD') {
          // The order waits for its payment and the cart stays until the card is authorized. The key is kept: a repeat
          // (the browser's back button) gets the same order and payment page instead of a second order.
          const url = externalUrl(data.checkoutCart.checkoutUrl)
          if (url) {
            setRedirecting(true)
            redirectToExternal(url)
          } else {
            setCompletedOrder({ id: data.checkoutCart.id, number: data.checkoutCart.number, total: data.checkoutCart.total, awaitingPayment: true })
          }
          return
        }
        setCompletedOrder({ id: data.checkoutCart.id, number: data.checkoutCart.number, total: data.checkoutCart.total })
        newKey()
        if (draftOwner) clearCartDraft()
        setSnapshot(await readCurrent())
      } catch (error) {
        setCheckoutError(error instanceof Error ? error : new Error('Checkout failed'))
        // The card order never got a payment page (or was cancelled and its stock released, so the cart still has its items):
        // repeating the key would answer ORDER_NOT_AWAITING_PAYMENT, so the next try is a new purchase.
        const paymentsDown = errorExtensions(error).some((extensions) => extensions.code === 'SERVICE_UNAVAILABLE' && extensions.service === 'PAYMENTS')
        if (paymentMethod === 'CARD' && (paymentsDown || hasErrorCode(error, 'CARD_PAYMENTS_UNAVAILABLE') || hasErrorCode(error, 'ORDER_NOT_AWAITING_PAYMENT'))) {
          newKey()
          const current = await readCurrent().catch(() => undefined)
          if (current) setSnapshot(current)
        }
      } finally {
        lock.current = false
        setPending(false)
      }
    },
    startNew: () => update(async () => {
      const cleared = await client.mutate({ mutation: ClearCart })
      if (!cleared.data?.clearCart) throw new Error('Cart was not cleared')
      return readCurrent()
    }),
    async add(productId: string): Promise<'added' | 'mismatch' | 'failed'> {
      let mismatch = false
      const result = await update(async () => {
        try {
          return (await client.mutate({ mutation: AddProduct, variables: { productId }, fetchPolicy: 'no-cache' })).data?.addToCart
        } catch (error) {
          if (!hasErrorCode(error, 'CART_STORE_MISMATCH')) throw error
          const current = await readCurrent()
          mismatch = !!current
          return current
        }
      })
      if (mismatch) return 'mismatch'
      return result ? 'added' : 'failed'
    },
    async addShoppingList(listId: string, storeId: string) {
      let added = false
      await update(async () => {
        const response = await client.mutate({
          mutation: AddShoppingList,
          variables: { listId, storeId },
          fetchPolicy: 'no-cache',
        })
        const next = response.data?.addShoppingListToCart
        if (!next) throw new Error('Shopping list was not added to the cart')
        added = true
        return next
      })
      return added
    },
    change: (id: CartItemId, quantity: number) => update(async () =>
      (await client.mutate({ mutation: ChangeQuantity, variables: { ...id, quantity }, fetchPolicy: 'no-cache' })).data?.setCartItemQuantity),
    remove: (id: CartItemId) => update(async () =>
      (await client.mutate({ mutation: RemoveLine, variables: id, fetchPolicy: 'no-cache' })).data?.removeFromCart),
  }
}
