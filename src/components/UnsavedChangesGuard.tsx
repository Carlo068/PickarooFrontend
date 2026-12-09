import { useCallback, useEffect, useId, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useBlocker } from 'react-router'
import type { BlockerFunction } from 'react-router'

/** The confirmation: focus goes to "Stay" and comes back to what had it, Tab stays inside, Escape and the backdrop mean stay. */
function LeaveDialog({ onStay, onLeave }: { onStay: () => void; onLeave: () => void }) {
  const { t } = useTranslation()
  const titleId = useId()
  const textId = useId()
  const dialog = useRef<HTMLDivElement>(null)
  const stay = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const opener = document.activeElement
    stay.current?.focus()
    return () => {
      // The clicked link (or whatever had focus before); gone when the page was left.
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') onStay()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onStay])

  function trapTab(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Tab' || !dialog.current) return
    const buttons = [...dialog.current.querySelectorAll<HTMLElement>('button')]
    const first = buttons[0]
    const last = buttons[buttons.length - 1]
    const active = document.activeElement
    const inside = dialog.current.contains(active)
    // Past either end (or lost behind the backdrop): wrap around.
    if (inside && !(event.shiftKey && active === first) && !(!event.shiftKey && active === last)) return
    event.preventDefault()
    const target = inside && event.shiftKey ? last : first
    target.focus()
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" onKeyDown={trapTab}>
      <div className="absolute inset-0 bg-black/40" aria-hidden="true" onClick={onStay} />
      <div
        ref={dialog}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={textId}
        className="relative flex w-full max-w-md flex-col gap-3 rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-5 shadow-xl"
      >
        <h2 id={titleId} className="text-lg font-semibold">{t('leaveGuard.title')}</h2>
        <p id={textId} className="text-sm text-(--pickaroo-muted)">{t('leaveGuard.text')}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <button ref={stay} className="btn-secondary" type="button" onClick={onStay}>{t('leaveGuard.stay')}</button>
          <button className="btn-danger" type="button" onClick={onLeave}>{t('leaveGuard.leave')}</button>
        </div>
      </div>
    </div>
  )
}

/**
 * While `when` is true, leaving the page asks first: closing or reloading the tab through the browser's own prompt
 * (`beforeunload`), and an in-app navigation to another path (a link, the back button, `navigate`) through a dialog.
 * A move inside the same path (a filter in the query string) never asks. Renders nothing until a navigation is blocked.
 * Needs a data router (`useBlocker`); `BrowserRouter` cannot block.
 */
function UnsavedChangesGuard({ when }: { when: boolean }) {
  useEffect(() => {
    if (!when) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [when])

  const shouldBlock = useCallback<BlockerFunction>(
    ({ currentLocation, nextLocation }) => when && currentLocation.pathname !== nextLocation.pathname,
    [when],
  )
  const blocker = useBlocker(shouldBlock)

  // The edits were saved while the dialog was open: nothing is left to lose, so the navigation goes on.
  useEffect(() => {
    if (blocker.state === 'blocked' && !when) blocker.proceed()
  }, [blocker, when])

  if (blocker.state !== 'blocked') return null
  return <LeaveDialog onStay={blocker.reset} onLeave={blocker.proceed} />
}

export default UnsavedChangesGuard
