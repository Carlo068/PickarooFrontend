import { useApolloClient } from '@apollo/client/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { BranchOrdersQuery, OrderStatus } from '../../gql/graphql'
import { OrdersQuery } from '../../graphql/operations'

export type OrderRow = BranchOrdersQuery['orders'][number]

/** The screen's page size, and the API's hard cap per request. */
export const PAGE_SIZE = 20
const MAX_PAGE = 100

/** A status as the API takes it: one status, or `null` for no filter. */
export type StatusArg = OrderStatus | null

/** The loaded prefix of the API's newest-first list for one status (or for all of them). */
export interface Stream {
  status: StatusArg
  rows: OrderRow[]
  /** Older orders exist beyond the loaded rows. */
  hasMore: boolean
}

const time = (row: OrderRow) => Date.parse(row.createdAt)

/**
 * Merges the streams newest first. A stream that still has more pages may hold orders newer than the oldest one
 * it has loaded, so rows older than the newest of those "horizons" are held back until the next page; this keeps the
 * merged list a true prefix of the combined, newest-first order.
 */
export function mergeStreams(streams: readonly Stream[]): OrderRow[] {
  const horizons = streams.filter((s) => s.hasMore && s.rows.length > 0).map((s) => time(s.rows[s.rows.length - 1]))
  const horizon = horizons.length > 0 ? Math.max(...horizons) : -Infinity
  return streams
    .flatMap((s) => s.rows)
    .filter((row) => time(row) >= horizon)
    .sort((a, b) => time(b) - time(a) || b.id.localeCompare(a.id))
}

/**
 * Folds a poll into the loaded streams. `pages[i]` is the first `PAGE_SIZE + 1` rows of `streams[i]` (one more than a
 * page, to know whether the stream goes on).
 *
 * - Fits in one page: the stream is exhausted and is exactly that page.
 * - Overlaps what was loaded (some loaded row is in the page): the page replaces its rows by id, new rows land on top, and
 *   loaded rows that should be inside the page's range but are not in it have left the stream (their status changed), so
 *   they go. Rows deeper than the page stay as they were until an explicit refresh.
 * - Does not overlap: the loaded rows might not touch the page any more (many new orders), so keeping them would leave a
 *   gap; the stream restarts at the page and "load more" brings the rest.
 *
 * A row in any fresh page is dropped from every stream's older rows: an order has one status, so it moved.
 */
export function mergePolled(streams: readonly Stream[], pages: readonly OrderRow[][]): Stream[] {
  const fresh = new Set(pages.flatMap((got) => got.slice(0, PAGE_SIZE).map((row) => row.id)))
  return streams.map((stream, index) => {
    const got = pages[index]
    const page = got.slice(0, PAGE_SIZE)
    if (got.length <= PAGE_SIZE) return { ...stream, rows: page, hasMore: false }
    const pageIds = new Set(page.map((row) => row.id))
    if (!stream.rows.some((row) => pageIds.has(row.id))) return { ...stream, rows: page, hasMore: true }
    const cutoff = time(page[page.length - 1])
    const deeper = stream.rows.filter((row) => !fresh.has(row.id) && time(row) <= cutoff)
    return { ...stream, rows: [...page, ...deeper], hasMore: stream.hasMore }
  })
}

interface State {
  key: string
  streams: Stream[] | null
  error: unknown
  updatedAt: number | null
  loadingMore: boolean
  /** How many "load more" requests have finished (also the failed ones). */
  moreLoads: number
  refreshing: boolean
}

interface Params {
  /** Null means no store filter ("All stores"). */
  storeId: string | null
  /** One request stream per entry; `[null]` for "all statuses". Keep the array stable between renders. */
  statuses: readonly StatusArg[]
  /** False while the scope is not final or there is nothing to list. */
  enabled: boolean
}

/**
 * - `full`: reloads every row already shown from the start (one page for a stream not loaded yet).
 * - `poll`: reloads only the first page of each stream and folds it in (`mergePolled`).
 * - `more`: appends the next page of each stream that has one.
 */
type Kind = 'full' | 'poll' | 'more'

/**
 * Loads the orders of one or more statuses, newest first, with "load more", a `refresh` that reloads every page
 * already shown (so the list does not jump) and a cheap `poll`. The API filters by one status per request, so several
 * statuses are several streams merged by `mergeStreams`.
 *
 * Loads never overlap: they run one after another on a queue, each reading the rows as the previous one left them, so
 * "load more" and a poll cannot overwrite each other. A poll that finds the queue busy is skipped; a refresh or "load
 * more" waits its turn. Leaving the scope (store or filter change, `enabled` off, unmount) aborts the running request and
 * discards whatever was queued.
 */
export function useOrderList({ storeId, statuses, enabled }: Params) {
  const client = useApolloClient()
  const key = `${storeId ?? ''}|${statuses.map((s) => s ?? '').join(',')}`
  const [state, setState] = useState<State>({ key, streams: null, error: null, updatedAt: null, loadingMore: false, moreLoads: 0, refreshing: false })
  // The rows as the last finished load left them; `state` is the same value, one render behind.
  const current = useRef(state)
  const generation = useRef(0)
  const controller = useRef<AbortController | null>(null)
  const queue = useRef<{ tail: Promise<void>; waiting: number; full: Promise<void> | null }>({
    tail: Promise.resolve(),
    waiting: 0,
    full: null,
  })

  const commit = useCallback((patch: Partial<State>) => {
    current.current = { ...current.current, ...patch }
    setState(current.current)
  }, [])

  const fetchRows = useCallback(
    async (status: StatusArg, from: number, count: number, signal: AbortSignal) => {
      const rows: OrderRow[] = []
      for (let offset = 0; offset < count; offset += MAX_PAGE) {
        const result = await client.query({
          query: OrdersQuery,
          variables: { storeId: storeId ?? undefined, status: status ?? undefined, limit: Math.min(MAX_PAGE, count - offset), offset: from + offset },
          fetchPolicy: 'no-cache',
          context: { fetchOptions: { signal } },
        })
        rows.push(...(result.data?.orders ?? []))
      }
      return rows
    },
    [client, storeId],
  )

  /** Asks for one row more than it keeps, so "there is more" is known rather than guessed from a full page. */
  const loadStream = useCallback(
    async (status: StatusArg, want: number, signal: AbortSignal): Promise<Stream> => {
      const got = await fetchRows(status, 0, want + 1, signal)
      return { status, rows: got.slice(0, want), hasMore: got.length > want }
    },
    [fetchRows],
  )

  const execute = useCallback(
    async (kind: Kind, run: number) => {
      const abort = new AbortController()
      controller.current = abort
      const loaded = current.current.key === key ? current.current.streams : null
      // Nothing to build on yet (first load, or the last one failed): load from the start.
      const effective: Kind = loaded ? kind : 'full'
      try {
        let streams: Stream[]
        if (effective === 'poll' && loaded) {
          const pages = await Promise.all(loaded.map((stream) => fetchRows(stream.status, 0, PAGE_SIZE + 1, abort.signal)))
          streams = mergePolled(loaded, pages)
        } else if (effective === 'more' && loaded) {
          streams = await Promise.all(
            loaded.map(async (stream): Promise<Stream> => {
              if (!stream.hasMore) return stream
              const got = await fetchRows(stream.status, stream.rows.length, PAGE_SIZE + 1, abort.signal)
              // New orders shift the offsets, so a row may already be loaded.
              const known = new Set(stream.rows.map((row) => row.id))
              const page = got.slice(0, PAGE_SIZE).filter((row) => !known.has(row.id))
              return { ...stream, rows: [...stream.rows, ...page], hasMore: got.length > PAGE_SIZE }
            }),
          )
        } else {
          streams = await Promise.all(
            statuses.map((status, index) => loadStream(status, Math.max(loaded?.[index]?.rows.length ?? 0, PAGE_SIZE), abort.signal)),
          )
        }
        if (run !== generation.current) return
        commit({
          key,
          streams,
          error: null,
          ...(kind === 'more' ? { loadingMore: false, moreLoads: current.current.moreLoads + 1 } : { updatedAt: Date.now() }),
          ...(kind === 'full' ? { refreshing: false } : {}),
        })
      } catch (error) {
        if (run !== generation.current) return
        commit({
          key,
          streams: loaded,
          error,
          ...(kind === 'more' ? { loadingMore: false, moreLoads: current.current.moreLoads + 1 } : {}),
          ...(kind === 'full' ? { refreshing: false } : {}),
        })
      } finally {
        if (controller.current === abort) controller.current = null
      }
    },
    [key, statuses, fetchRows, loadStream, commit],
  )

  /** Runs a load after the ones before it. A poll is dropped when anything is running or waiting. */
  const enqueue = useCallback(
    (kind: Kind): Promise<void> => {
      const q = queue.current
      if (kind === 'poll' && q.waiting > 0) return Promise.resolve()
      if (kind === 'full' && q.full) return q.full
      const run = generation.current
      q.waiting += 1
      const task: Promise<void> = q.tail
        .then(() => {
          if (kind === 'full' && q.full === task) q.full = null
          // The scope changed while this waited.
          return run === generation.current ? execute(kind, run) : undefined
        })
        .finally(() => {
          q.waiting -= 1
        })
      q.tail = task
      if (kind === 'full') q.full = task
      return task
    },
    [execute],
  )

  useEffect(() => {
    if (!enabled) return
    const q = queue.current
    void enqueue('full')
    return () => {
      generation.current += 1
      controller.current?.abort()
      q.full = null
      // The load these belonged to is discarded, so nothing else will clear them.
      commit({ refreshing: false, loadingMore: false })
    }
  }, [enabled, enqueue, commit])

  const refresh = useCallback(() => {
    if (!enabled) return Promise.resolve()
    if (current.current.key === key) commit({ refreshing: true })
    return enqueue('full')
  }, [enabled, key, enqueue, commit])

  const poll = useCallback(() => (enabled ? enqueue('poll') : Promise.resolve()), [enabled, enqueue])

  const loadMore = useCallback(async () => {
    const loaded = current.current
    if (!enabled || !loaded.streams || loaded.key !== key || loaded.loadingMore) return
    commit({ loadingMore: true })
    await enqueue('more')
  }, [enabled, key, enqueue, commit])

  const streams = state.key === key ? state.streams : null
  return {
    rows: streams ? mergeStreams(streams) : [],
    hasMore: !!streams && streams.some((s) => s.hasMore),
    /** First load of this filter: nothing to show yet. */
    loading: enabled && streams === null && !state.error,
    /** A failed load; `rows` still holds the last good data when a refresh failed. */
    error: state.error,
    refreshing: state.refreshing,
    loadingMore: state.loadingMore,
    /**
     * Counts the finished "load more" requests. `loadingMore` going true and back to false can land in one render (the
     * response arrives before React renders the true), so an effect that chains loads on `loadingMore` alone would
     * never see the end of one; this changes with every end.
     */
    moreLoads: state.moreLoads,
    updatedAt: streams ? state.updatedAt : null,
    refresh,
    poll,
    loadMore,
  }
}
