import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Outlet } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import LanguageSwitch from '../../components/LanguageSwitch'
import { StoreIcon } from '../../components/StoreIcon'
import SidebarNav from '../../dashboard/SidebarNav'
import { StoreProvider } from '../../dashboard/StoreProvider'
import StoreSelector from '../../dashboard/StoreSelector'

const DRAWER_ID = 'dashboard-drawer'
const FOCUSABLE = 'a[href], button:not(:disabled)'

/** Shell for everything under /app (RequireAuth wraps it in App.tsx): header, sidebar (a drawer below `md`) and the screen. */
function DashboardLayout() {
  const { t } = useTranslation()
  const { user, access, signOut } = useAuth()
  const [signingOut, setSigningOut] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const drawer = useRef<HTMLDivElement>(null)
  // Roles are translated by key; a role the dashboard does not know yet (OWNER) is shown raw.
  const role = access?.role ?? user?.role

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false)
    menuButton.current?.focus()
  }, [])

  // Focus moves into the drawer when it opens; Escape closes it and gives focus back to the menu button.
  useEffect(() => {
    if (!drawerOpen) return
    closeButton.current?.focus()
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') closeDrawer()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [drawerOpen, closeDrawer])

  // Growing past the `md` breakpoint shows the static sidebar, so the drawer must not stay open behind it.
  useEffect(() => {
    if (!drawerOpen || typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(min-width: 768px)')
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setDrawerOpen(false)
    }
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [drawerOpen])

  // Keeps Tab inside the open drawer.
  function trapTab(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Tab' || !drawer.current) return
    const focusable = [...drawer.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
    if (focusable.length === 0) return
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  function onDrawerClick(event: MouseEvent<HTMLElement>) {
    if ((event.target as HTMLElement).closest('a')) closeDrawer()
  }

  return (
    <StoreProvider key={user?.id}>
      <div className="min-h-screen bg-(--pickaroo-page) text-(--pickaroo-onyx)">
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-(--pickaroo-border) bg-(--pickaroo-panel) px-4 py-3">
          <div className="flex items-center gap-2">
            <button
              ref={menuButton}
              className="grid h-9 w-9 place-items-center rounded-lg border border-(--pickaroo-border) md:hidden"
              type="button"
              aria-label={t('dashboard.openMenu')}
              aria-expanded={drawerOpen}
              aria-controls={DRAWER_ID}
              onClick={() => setDrawerOpen((open) => !open)}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <span className="font-medium">{t('dashboard.title')}</span>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            {user && (
              <span className="min-w-0 truncate text-sm">
                <span className="font-medium">{user.name}</span>
                {role && <span className="ml-2 text-(--pickaroo-muted)">{t(`roles.${role}`, { defaultValue: role })}</span>}
              </span>
            )}
            <StoreSelector />
            <Link className="text-sm whitespace-nowrap text-(--pickaroo-muted) hover:text-(--pickaroo-orange)" to="/">{t('dashboard.backToStore')}</Link>
            <LanguageSwitch />
            <button
              className="text-sm whitespace-nowrap text-(--pickaroo-muted) hover:text-(--pickaroo-orange) disabled:opacity-60"
              type="button"
              disabled={signingOut}
              onClick={() => {
                setSigningOut(true)
                void signOut()
              }}
            >
              {t('auth.signOut')}
            </button>
          </div>
        </header>
        {access?.degraded && (
          <div className="border-b border-(--pickaroo-amber) bg-amber-50 px-4 py-2 text-sm" role="alert">
            {t('auth.degradedWarning')}
          </div>
        )}

        {/* Below `md`: a drawer, hidden (and out of the tab order) until opened. */}
        <div
          id={DRAWER_ID}
          ref={drawer}
          className="fixed inset-0 z-40 md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={t('dashboard.menuLabel')}
          hidden={!drawerOpen}
          onKeyDown={trapTab}
        >
          <div className="absolute inset-0 bg-black/40" aria-hidden="true" onClick={closeDrawer} />
          <div className="absolute inset-y-0 left-0 w-64 max-w-[80vw] overflow-y-auto bg-(--pickaroo-panel) shadow-xl" onClick={onDrawerClick}>
            <div className="flex justify-end p-2">
              <button
                ref={closeButton}
                className="grid h-9 w-9 place-items-center rounded-lg border border-(--pickaroo-border)"
                type="button"
                aria-label={t('dashboard.closeMenu')}
                onClick={closeDrawer}
              >
                <StoreIcon name="x" size={18} />
              </button>
            </div>
            <SidebarNav />
          </div>
        </div>

        <div className="flex">
          <aside className="hidden w-60 shrink-0 border-r border-(--pickaroo-border) bg-(--pickaroo-panel) md:block">
            <SidebarNav />
          </aside>
          <main className="min-w-0 flex-1 p-6"><Outlet /></main>
        </div>
      </div>
    </StoreProvider>
  )
}

export default DashboardLayout
