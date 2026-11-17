import { useContext } from 'react'
import { StoreContext } from './StoreContext'
import type { StoreContextValue } from './StoreContext'

/**
 * The store the dashboard is working on. Screens read `scope` (`all`, `store` or `none`) and wait while `loading`
 * is true instead of querying with a scope that may still change.
 */
export function useCurrentStore(): StoreContextValue {
  const value = useContext(StoreContext)
  if (!value) throw new Error('useCurrentStore must be used inside <StoreProvider>')
  return value
}
