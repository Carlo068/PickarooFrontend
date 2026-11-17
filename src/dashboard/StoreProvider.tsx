import { useQuery } from '@apollo/client/react'
import { useCallback, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { hasPermission } from '../auth/access'
import { useAuth } from '../auth/useAuth'
import { StoresQuery } from '../graphql/operations'
import { StoreContext } from './StoreContext'
import type { StoreContextValue, StoreOption, StoreScope } from './StoreContext'
import { ALL_STORES_PERMISSION, ALL_STORES_VALUE, readStoreChoice, writeStoreChoice } from './storeChoice'

/**
 * Owns the store selection. Options are `access.stores`, or the full public store list for users with `scope:all_stores`
 * (with "All stores" first). The choice is kept per user in localStorage; a remembered store that is no longer an option
 * falls back to the first option. Mount it with `key={userId}` so another user starts from their own choice.
 * While an all-stores user's list is loading, `scope` keeps their saved store (never "All stores" by default) and `loading`
 * is true so screens wait for the final answer.
 */
export function StoreProvider({ children }: { children: ReactNode }) {
  const { user, access } = useAuth()
  const userId = user?.id
  const allStoresScope = hasPermission(access, ALL_STORES_PERMISSION)
  const [choice, setChoice] = useState(() => readStoreChoice(userId))
  const listQuery = useQuery(StoresQuery, { skip: !allStoresScope })

  const stores = useMemo<StoreOption[]>(() => {
    const own = (access?.stores ?? []).map(({ id, name }) => ({ id, name }))
    if (!allStoresScope) return own
    return listQuery.data?.stores.map(({ id, name }) => ({ id, name })) ?? own
  }, [access, allStoresScope, listQuery.data])

  const loading = allStoresScope && listQuery.loading

  // Option values in display order: the all-stores sentinel (when allowed), then store ids.
  const values = useMemo(
    () => (allStoresScope ? [ALL_STORES_VALUE, ...stores.map((s) => s.id)] : stores.map((s) => s.id)),
    [allStoresScope, stores],
  )
  const effective = choice !== null && values.includes(choice) ? choice : (values[0] ?? null)
  // A saved store of an all-stores user stays the scope while the list loads, so it never flips to "All stores" and back.
  const scopeStoreId =
    loading && choice !== null && choice !== ALL_STORES_VALUE ? choice : effective !== ALL_STORES_VALUE ? effective : null
  const scopeKind = scopeStoreId !== null ? 'store' : effective === null ? 'none' : 'all'
  const scope = useMemo<StoreScope>(
    () => (scopeStoreId !== null ? { kind: 'store', id: scopeStoreId } : { kind: scopeKind as 'all' | 'none' }),
    [scopeKind, scopeStoreId],
  )

  const setStoreId = useCallback(
    (id: string | null) => {
      const value = id ?? ALL_STORES_VALUE
      setChoice(value)
      if (userId) writeStoreChoice(userId, value)
    },
    [userId],
  )

  const value = useMemo<StoreContextValue>(
    () => ({ stores, allStoresScope, scope, store: stores.find((s) => s.id === scopeStoreId) ?? null, setStoreId, loading }),
    [stores, allStoresScope, scope, scopeStoreId, setStoreId, loading],
  )
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
