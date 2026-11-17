import { createContext } from 'react'

export interface StoreOption {
  id: string
  name: string
}

export interface StoreContextValue {
  /** Stores the user can pick, without the all-stores entry. */
  stores: StoreOption[]
  /** True when the user holds `scope:all_stores`, so "All stores" is an option. */
  allStoresScope: boolean
  /** The chosen store id, or null for "All stores" (and when there is nothing to choose). */
  storeId: string | null
  /** The chosen store, null for "All stores" or when there is none. */
  store: StoreOption | null
  setStoreId: (id: string | null) => void
  /** True while the full store list of an all-stores user is loading. */
  loading: boolean
}

export const StoreContext = createContext<StoreContextValue | null>(null)
