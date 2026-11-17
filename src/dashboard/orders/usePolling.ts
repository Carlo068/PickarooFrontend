import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Calls `callback` every `intervalMs` while the tab is visible. A hidden tab does not poll; coming back runs it
 * once right away and restarts the timer. When the callback returns a promise, ticks that arrive before it settles are
 * skipped, so a slow request is never stacked on itself.
 */
export function usePolling(callback: () => void | Promise<unknown>, intervalMs: number, enabled = true) {
  const latest = useRef(callback)
  const running = useRef(false)
  useEffect(() => {
    latest.current = callback
  })

  const run = useCallback(() => {
    if (running.current) return
    const result = latest.current()
    if (result) {
      running.current = true
      void Promise.resolve(result)
        .catch(() => undefined)
        .finally(() => {
          running.current = false
        })
    }
  }, [])

  useEffect(() => {
    if (!enabled) return
    let timer: number | undefined
    const stop = () => {
      window.clearInterval(timer)
      timer = undefined
    }
    const start = () => {
      stop()
      timer = window.setInterval(run, intervalMs)
    }
    const onVisibility = () => {
      if (document.hidden) {
        stop()
      } else {
        run()
        start()
      }
    }
    if (!document.hidden) start()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [intervalMs, enabled, run])
}

/** How often the relative times ("hace 12 segundos") are recomputed: often enough to look alive, no per-second timer. */
export const RELATIVE_TICK_MS = 15_000

/** The current time in ms, refreshed every `intervalMs`, so relative times stay current. */
export function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(timer)
  }, [intervalMs])
  return now
}
