import { useCallback } from 'react'
import { useSearchParams } from 'react-router'

export type InventorySort = 'name' | 'stock'

export const DEFAULT_SORT: InventorySort = 'name'

export function parseSort(value: string | null): InventorySort {
  return value === 'stock' ? 'stock' : DEFAULT_SORT
}

/** Sets or removes (when it is empty) one query parameter, keeping the others. */
function withParam(prev: URLSearchParams, name: string, value: string): URLSearchParams {
  const copy = new URLSearchParams(prev)
  if (value === '') copy.delete(name)
  else copy.set(name, value)
  return copy
}

/** The list filters, kept in the URL query (`?category=..&q=..&low=1&sort=stock`) so a reload keeps them. Defaults are left out. */
export function useInventoryFilters() {
  const [params, setParams] = useSearchParams()
  const category = params.get('category') ?? ''
  const search = params.get('q') ?? ''
  const lowOnly = params.get('low') === '1'
  const sort = parseSort(params.get('sort'))

  const set = useCallback(
    (name: string, value: string) => setParams((prev) => withParam(prev, name, value), { replace: true }),
    [setParams],
  )
  const setCategory = useCallback((value: string) => set('category', value), [set])
  const setSearch = useCallback((value: string) => set('q', value), [set])
  const setLowOnly = useCallback((value: boolean) => set('low', value ? '1' : ''), [set])
  const setSort = useCallback((value: InventorySort) => set('sort', value === DEFAULT_SORT ? '' : value), [set])
  /** Drops the category, search and low-stock filters (the sort stays). */
  const clear = useCallback(
    () =>
      setParams(
        (prev) => {
          const copy = new URLSearchParams(prev)
          ;['category', 'q', 'low'].forEach((name) => copy.delete(name))
          return copy
        },
        { replace: true },
      ),
    [setParams],
  )
  return { category, search, lowOnly, sort, setCategory, setSearch, setLowOnly, setSort, clear }
}
