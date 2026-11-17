import { useApolloClient } from '@apollo/client/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { InventoryProductsQuery } from '../../gql/graphql'
import { InventoryProductsQuery as ProductsQuery } from '../../graphql/operations'

export type ProductRow = NonNullable<InventoryProductsQuery['store']>['products'][number]

/** The screen's page size (one more is asked for, to know whether the list goes on); the API caps a request at 100. */
export const PAGE_SIZE = 50
const MAX_REQUEST = 100

interface State {
  key: string
  rows: ProductRow[] | null
  hasMore: boolean
  error: unknown
  loadingMore: boolean
  refreshing: boolean
}

interface Params {
  storeId: string | null
  categoryId: string
  search: string
  /** False while the scope is not final or there is nothing to list. */
  enabled: boolean
}

/**
 * The store's products (inactive ones too) for one category and search, with "load more", a `refresh` that reloads every
 * row already shown, and `patchStock` to fold a saved stock in without a request (a load that began before a save keeps
 * the saved stock). A load that is no longer wanted (another store or filter, a newer load, unmount) is discarded when it
 * lands, and the load that replaces it resets the loading flags; "load more" waits for a refresh.
 */
export function useStoreProducts({ storeId, categoryId, search, enabled }: Params) {
  const client = useApolloClient()
  const key = `${storeId ?? ''}|${categoryId}|${search}`
  const [state, setState] = useState<State>({ key: '', rows: null, hasMore: false, error: null, loadingMore: false, refreshing: false })
  // The state as the last finished step left it; `state` is the same value, one render behind.
  const current = useRef(state)
  const generation = useRef(0)

  const commit = useCallback((patch: Partial<State>) => {
    current.current = { ...current.current, ...patch }
    setState(current.current)
  }, [])

  const fetchRows = useCallback(
    async (from: number, count: number) => {
      const rows: ProductRow[] = []
      for (let offset = 0; offset < count; offset += MAX_REQUEST) {
        const result = await client.query({
          query: ProductsQuery,
          variables: {
            storeId: storeId as string,
            categoryId: categoryId || undefined,
            search: search || undefined,
            limit: Math.min(MAX_REQUEST, count - offset),
            offset: from + offset,
          },
          fetchPolicy: 'no-cache',
        })
        rows.push(...(result.data?.store?.products ?? []))
      }
      return rows
    },
    [client, storeId, categoryId, search],
  )

  // Stocks saved while a load may still be in the air: a load that started before a save may have read the old stock.
  const saves = useRef(new Map<string, { stock: number; seq: number }>())
  const seq = useRef(0)
  const overlay = useCallback((rows: ProductRow[], since: number) => {
    return rows.map((row) => {
      const saved = saves.current.get(row.id)
      return saved && saved.seq > since ? { ...row, stock: saved.stock } : row
    })
  }, [])

  /** Reloads the rows already shown (or the first page) from the start. */
  const load = useCallback(async () => {
    const run = ++generation.current
    const since = seq.current
    const shown = current.current.key === key ? (current.current.rows?.length ?? 0) : 0
    const want = Math.max(shown, PAGE_SIZE)
    try {
      const got = await fetchRows(0, want + 1)
      if (run !== generation.current) return
      commit({ key, rows: overlay(got.slice(0, want), since), hasMore: got.length > want, error: null, loadingMore: false, refreshing: false })
    } catch (error) {
      if (run !== generation.current) return
      const kept = current.current.key === key ? current.current : null
      commit({ key, rows: kept?.rows ?? null, hasMore: kept?.hasMore ?? false, error, loadingMore: false, refreshing: false })
    }
  }, [key, fetchRows, commit, overlay])

  useEffect(() => {
    if (!enabled) return
    saves.current.clear()
    void load()
    return () => {
      generation.current += 1
    }
  }, [enabled, load])

  const refresh = useCallback(() => {
    if (!enabled) return Promise.resolve()
    if (current.current.key === key) commit({ refreshing: true })
    return load()
  }, [enabled, key, load, commit])

  const loadMore = useCallback(async () => {
    const loaded = current.current
    // A refresh in flight would be discarded by this load (and leave `refreshing` set), so it is waited for.
    if (!enabled || loaded.key !== key || !loaded.rows || loaded.loadingMore || loaded.refreshing) return
    const run = ++generation.current
    const since = seq.current
    commit({ loadingMore: true })
    try {
      const got = await fetchRows(loaded.rows.length, PAGE_SIZE + 1)
      if (run !== generation.current) return
      // Built over the rows as they are now (a save may have landed), and rows can shift between requests.
      const rows = current.current.rows ?? []
      const known = new Set(rows.map((row) => row.id))
      const page = overlay(got.slice(0, PAGE_SIZE), since).filter((row) => !known.has(row.id))
      commit({ rows: [...rows, ...page], hasMore: got.length > PAGE_SIZE, error: null, loadingMore: false })
    } catch (error) {
      if (run !== generation.current) return
      commit({ error, loadingMore: false })
    }
  }, [enabled, key, fetchRows, commit, overlay])

  const patchStock = useCallback(
    (id: string, stock: number) => {
      saves.current.set(id, { stock, seq: ++seq.current })
      const rows = current.current.rows
      if (rows) commit({ rows: rows.map((row) => (row.id === id ? { ...row, stock } : row)) })
    },
    [commit],
  )

  const ours = state.key === key
  return {
    rows: ours ? (state.rows ?? []) : [],
    hasMore: ours && state.hasMore,
    /** First load of this scope and filters: nothing to show yet. */
    loading: enabled && !(ours && (state.rows || state.error)),
    error: ours ? state.error : null,
    refreshing: ours && state.refreshing,
    loadingMore: ours && state.loadingMore,
    refresh,
    loadMore,
    patchStock,
  }
}
