import { useApolloClient, useQuery } from '@apollo/client/react'
import { useRef, useState } from 'react'
import { useFragment } from '../gql'
import type { ShopperCartQuery } from '../gql/graphql'
import { AddProduct, CartDetails, ChangeQuantity, ReadCart, RemoveLine } from './operations'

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
  const lock = useRef(false)
  const cart = useFragment(CartDetails, snapshot ?? query.data?.cart)

  async function update(operation: () => Promise<Snapshot | undefined | null>) {
    if (!signedIn || lock.current || query.loading) return
    lock.current = true
    setPending(true)
    setFailure(undefined)
    try {
      const result = await operation()
      if (!result) throw new Error('Missing cart response')
      setSnapshot(result)
    } catch (error) {
      setFailure(error instanceof Error ? error : new Error('Cart update failed'))
    } finally {
      lock.current = false
      setPending(false)
    }
  }

  return {
    cart, busy: query.loading || pending, error: failure ?? query.error,
    retry() {
      setSnapshot(undefined)
      setFailure(undefined)
      void query.refetch().catch(() => undefined)
    },
    add: (productId: string) => update(async () =>
      (await client.mutate({ mutation: AddProduct, variables: { productId }, fetchPolicy: 'no-cache' })).data?.addToCart),
    change: (id: CartItemId, quantity: number) => update(async () =>
      (await client.mutate({ mutation: ChangeQuantity, variables: { ...id, quantity }, fetchPolicy: 'no-cache' })).data?.setCartItemQuantity),
    remove: (id: CartItemId) => update(async () =>
      (await client.mutate({ mutation: RemoveLine, variables: id, fetchPolicy: 'no-cache' })).data?.removeFromCart),
  }
}
