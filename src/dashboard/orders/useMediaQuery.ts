import { useSyncExternalStore } from 'react'

/** Whether a CSS media query matches now and as it changes. Without `matchMedia` (jsdom) it assumes a wide screen. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia?.(query)
      list?.addEventListener('change', onChange)
      return () => list?.removeEventListener('change', onChange)
    },
    () => (window.matchMedia ? window.matchMedia(query).matches : true),
  )
}
