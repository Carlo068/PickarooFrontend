import { useApolloClient } from '@apollo/client/react'
import { useEffect, useState } from 'react'
import type { StorefrontProductsQuery } from '../gql/graphql'
import { ProductsQuery } from '../graphql/operations'
import { matchesCollection, type Collection } from './collections'

type Products = StorefrontProductsQuery['products']
export const PAGE_SIZE = 24

// The gateway filters by store, text and category. Apply the editorial selection
// across successive gateway pages before slicing the shopper's result page.
export function useCollectionPage(collection: Collection | undefined, storeId: string, category: string, search: string, page: number) {
  const client = useApolloClient()
  const [attempt, setAttempt] = useState(0)
  const key = JSON.stringify([collection, storeId, category, search, page, attempt])
  const [result, setResult] = useState<{ key: string; products?: Products; error?: Error }>()

  useEffect(() => {
    if (!collection) return
    const selection = collection
    const controller = new AbortController()
    async function load() {
      const matches: Products = []
      const start = (page - 1) * PAGE_SIZE
      const limit = 100
      for (let offset = 0; matches.length <= start + PAGE_SIZE; offset += limit) {
        const { data } = await client.query({
          query: ProductsQuery, fetchPolicy: 'no-cache',
          variables: { storeId: storeId || null, categoryId: category || null, search: search.trim() || null, offset, limit },
          context: { queryDeduplication: false, fetchOptions: { signal: controller.signal } },
        })
        if (controller.signal.aborted) return
        if (!data) throw new Error('Missing catalog page')
        matches.push(...data.products.filter(product => matchesCollection(product, selection)))
        if (data.products.length < limit) break
      }
      setResult({ key, products: matches.slice(start, start + PAGE_SIZE + 1) })
    }
    void load().catch(error => {
      if (!controller.signal.aborted) setResult({ key, error })
    })
    return () => controller.abort()
  }, [client, key, collection, storeId, category, search, page])
  const current = result?.key === key ? result : undefined
  return { products: current?.products, error: current?.error, loading: !current, retry: () => setAttempt(n => n + 1) }
}
