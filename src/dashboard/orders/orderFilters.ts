import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import type { OrderMode, OrderStatus } from '../../gql/graphql'
import { ACTIVE_STATUSES, ORDER_STATUSES } from './transitions'
import type { StatusArg } from './useOrderList'

/** `active` = the five open statuses; `all` = every order; or one status. */
export type StatusFilter = 'active' | 'all' | OrderStatus
export type ModeFilter = 'all' | OrderMode

export const DEFAULT_STATUS_FILTER: StatusFilter = 'active'

/** The tab order of the status filter. */
export const STATUS_FILTERS: readonly StatusFilter[] = ['active', ...ORDER_STATUSES, 'all']

export function parseStatusFilter(value: string | null): StatusFilter {
  return value === 'all' || (ORDER_STATUSES as readonly string[]).includes(value ?? '')
    ? (value as StatusFilter)
    : DEFAULT_STATUS_FILTER
}

export function parseModeFilter(value: string | null): ModeFilter {
  return value === 'PICKUP' || value === 'DELIVERY' ? value : 'all'
}

/** The API requests a status filter needs: one per status, since `orders` takes a single status. */
export function statusesFor(filter: StatusFilter): readonly StatusArg[] {
  if (filter === 'active') return ACTIVE_STATUSES
  if (filter === 'all') return [null]
  return [filter]
}

/** Sets or removes (when it is the default) one query parameter, keeping the others. */
function withParam(prev: URLSearchParams, name: string, value: string, defaultValue: string): URLSearchParams {
  const copy = new URLSearchParams(prev)
  if (value === defaultValue) copy.delete(name)
  else copy.set(name, value)
  return copy
}

/** The list filters, kept in the URL query (`?status=READY&mode=DELIVERY`) so a reload keeps them. Defaults are left out. */
export function useOrderFilters() {
  const [params, setParams] = useSearchParams()
  const status = parseStatusFilter(params.get('status'))
  const mode = parseModeFilter(params.get('mode'))
  const statuses = useMemo(() => statusesFor(status), [status])

  const setStatus = useCallback(
    (next: StatusFilter) => setParams((prev) => withParam(prev, 'status', next, DEFAULT_STATUS_FILTER), { replace: true }),
    [setParams],
  )
  const setMode = useCallback(
    (next: ModeFilter) => setParams((prev) => withParam(prev, 'mode', next, 'all'), { replace: true }),
    [setParams],
  )
  /** Every order: no status and no mode. */
  const showAll = useCallback(
    () => setParams((prev) => withParam(withParam(prev, 'status', 'all', DEFAULT_STATUS_FILTER), 'mode', 'all', 'all'), { replace: true }),
    [setParams],
  )
  const query = params.toString()
  return { status, mode, statuses, setStatus, setMode, showAll, search: query ? `?${query}` : '' }
}
