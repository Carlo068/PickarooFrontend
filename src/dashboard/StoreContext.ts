import { createContext } from 'react'

export interface StoreOption {
  id: string
  name: string
}

/**
 * Which stores a screen works on. The three cases are different requests, so screens must tell them apart:
 * `all` = no store filter (users with `scope:all_stores`), `store` = that store, `none` = the user has no store at all.
 */
export type StoreScope = { kind: 'all' } | { kind: 'store'; id: string } | { kind: 'none' }

export interface StoreContextValue {
  /** Stores the user can pick, without the all-stores entry. */
  stores: StoreOption[]
  /** True when the user holds `scope:all_stores`, so "All stores" is an option. */
  allStoresScope: boolean
  /** What the dashboard is working on; while `loading` is true it is not final, so screens wait before querying. */
  scope: StoreScope
  /** The chosen store, null for "All stores", for no store, or while the full list of an all-stores user is loading. */
  store: StoreOption | null
  setStoreId: (id: string | null) => void
  /** True while the full store list of an all-stores user is loading: `scope` may still change. */
  loading: boolean
}

export const StoreContext = createContext<StoreContextValue | null>(null)
