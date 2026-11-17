import { useContext } from 'react'
import { StoreContext } from './StoreContext'
import type { StoreContextValue } from './StoreContext'

/** The store the dashboard is working on; screens filter by `storeId` (null means all stores). */
export function useCurrentStore(): StoreContextValue {
  const value = useContext(StoreContext)
  if (!value) throw new Error('useCurrentStore must be used inside <StoreProvider>')
  return value
}
