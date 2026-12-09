import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

/**
 * Visible name of an icon-only button, on hover and keyboard focus (the CSS is in index.css, `.tooltip-host`). It is
 * hidden from assistive technology: the button keeps its own `aria-label`. Escape dismisses it until the pointer or the
 * focus comes back. `below` is for the bars at the top of the page, `end` for the buttons at its right edge.
 */
export function Tooltip({ text, below = false, end = false, className, children }: { text: string; below?: boolean; end?: boolean; className?: string; children: ReactNode }) {
  const [active, setActive] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  useEffect(() => {
    if (!active) return
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setDismissed(true) }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [active])
  const show = () => { setActive(true); setDismissed(false) }
  return (
    <span className={className ? `tooltip-host ${className}` : 'tooltip-host'} data-dismissed={dismissed || undefined} onPointerEnter={show} onFocus={show} onPointerLeave={event => { if (!event.currentTarget.contains(document.activeElement)) setActive(false) }} onBlur={() => setActive(false)}>
      {children}
      <span className={`tooltip ${below ? 'tooltip-below' : ''} ${end ? 'tooltip-end' : ''}`} aria-hidden="true"><span>{text}</span></span>
    </span>
  )
}
