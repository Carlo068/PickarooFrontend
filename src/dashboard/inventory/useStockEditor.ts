import { useApolloClient } from '@apollo/client/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { SetProductStockMutation } from '../../graphql/operations'
import { parseStock } from './stock'

/** How long the "Saved" confirmation stays on a row. */
export const SAVED_MS = 2500

export interface RowStatus {
  saving: boolean
  /** The failed save's error; the screen translates it by code. The draft is kept so the user can retry. */
  error: unknown
  saved: boolean
}

const without = <T>(map: Record<string, T>, id: string) =>
  Object.fromEntries(Object.entries(map).filter(([key]) => key !== id))

const IDLE: RowStatus = { saving: false, error: null, saved: false }

/**
 * The unsaved stock edits (`drafts`, the text of each input by product id), the stock each draft started from (`bases`,
 * to notice a server value that changed under it) and the state of each row's save.
 * Only one save per row runs at a time; a successful save drops the draft and calls `onSaved` with the new stock.
 */
export function useStockEditor(onSaved: (id: string, stock: number) => void) {
  const client = useApolloClient()
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [bases, setBases] = useState<Record<string, number>>({})
  const [statuses, setStatuses] = useState<Record<string, RowStatus>>({})
  const inFlight = useRef(new Set<string>())
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>())

  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach((timer) => clearTimeout(timer))
  }, [])

  const patchStatus = useCallback((id: string, patch: Partial<RowStatus>) => {
    setStatuses((prev) => ({ ...prev, [id]: { ...(prev[id] ?? IDLE), ...patch } }))
  }, [])

  const clearSavedTimer = useCallback((id: string) => {
    const timer = timers.current.get(id)
    if (timer) clearTimeout(timer)
    timers.current.delete(id)
  }, [])

  /** Typing (or a stepper): keeps the text, remembers the stock it started from, and forgets an old error or confirmation. */
  const setDraft = useCallback(
    (id: string, text: string, base: number) => {
      clearSavedTimer(id)
      setDrafts((prev) => ({ ...prev, [id]: text }))
      setBases((prev) => (id in prev ? prev : { ...prev, [id]: base }))
      patchStatus(id, { error: null, saved: false })
    },
    [clearSavedTimer, patchStatus],
  )

  /** Escape (or taking the server's value): back to the saved stock. */
  const revert = useCallback(
    (id: string) => {
      if (inFlight.current.has(id)) return
      clearSavedTimer(id)
      setDrafts((prev) => without(prev, id))
      setBases((prev) => without(prev, id))
      patchStatus(id, { error: null, saved: false })
    },
    [clearSavedTimer, patchStatus],
  )

  const save = useCallback(
    async (id: string) => {
      if (inFlight.current.has(id)) return
      const stock = parseStock(drafts[id] ?? '')
      if (stock === null) return
      inFlight.current.add(id)
      clearSavedTimer(id)
      patchStatus(id, { saving: true, error: null, saved: false })
      try {
        await client.mutate({ mutation: SetProductStockMutation, variables: { id, stock } })
        onSaved(id, stock)
        setDrafts((prev) => without(prev, id))
        setBases((prev) => without(prev, id))
        patchStatus(id, { saving: false, saved: true })
        timers.current.set(id, setTimeout(() => patchStatus(id, { saved: false }), SAVED_MS))
      } catch (error) {
        patchStatus(id, { saving: false, error })
      } finally {
        inFlight.current.delete(id)
      }
    },
    [client, drafts, onSaved, clearSavedTimer, patchStatus],
  )

  return { drafts, bases, status: (id: string): RowStatus => statuses[id] ?? IDLE, setDraft, revert, save }
}
