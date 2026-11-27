import { useApolloClient, useQuery } from '@apollo/client/react'
import { useRef, useState } from 'react'
import { hasErrorCode } from '../graphql/errors'
import { useFragment } from '../gql'
import type { ShopperCartQuery } from '../gql/graphql'
import { AddProduct, CartDetails, ChangeQuantity, ClearCart, ReadCart, RemoveLine } from './operations'

export type CartItemId = { productId?: string | null; packageId?: string | null }
type Snapshot = ShopperCartQuery['cart']

export function useShopperCart(signedIn: boolean) {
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
  const lock = useRef(false)
  const cart = useFragment(CartDetails, snapshot ?? query.data?.cart)

  async function update(operation: () => Promise<Snapshot | undefined | null>) {
    if (!signedIn || lock.current || query.loading) return
    lock.current = true
    setPending(true)
    setReviewed(false)
    setFailure(undefined)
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
      query: ReadCart, fetchPolicy: 'no-cache', context: { queryDeduplication: false },
    })).data?.cart
  }

  return {
    cart, reviewed, busy: query.loading || pending, error: failure ?? (snapshot ? undefined : query.error),
    retry: () => update(readCurrent),
    async review() {
      if (await update(readCurrent)) setReviewed(true)
    },
    startNew: () => update(async () => {
      const cleared = await client.mutate({ mutation: ClearCart })
      if (!cleared.data?.clearCart) throw new Error('Cart was not cleared')
      return readCurrent()
    }),
    async add(productId: string) {
      let mismatch = false
      await update(async () => {
        try {
          return (await client.mutate({ mutation: AddProduct, variables: { productId }, fetchPolicy: 'no-cache' })).data?.addToCart
        } catch (error) {
          if (!hasErrorCode(error, 'CART_STORE_MISMATCH')) throw error
          const current = await readCurrent()
          mismatch = !!current
          return current
        }
      })
      return mismatch
    },
    change: (id: CartItemId, quantity: number) => update(async () =>
      (await client.mutate({ mutation: ChangeQuantity, variables: { ...id, quantity }, fetchPolicy: 'no-cache' })).data?.setCartItemQuantity),
    remove: (id: CartItemId) => update(async () =>
      (await client.mutate({ mutation: RemoveLine, variables: id, fetchPolicy: 'no-cache' })).data?.removeFromCart),
  }
}
