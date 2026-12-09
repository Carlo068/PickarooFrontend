import { useQuery } from '@apollo/client/react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router'
import { menuTitle } from '../auth/menu'
import type { MenuNode } from '../auth/menu'
import { useAuth } from '../auth/useAuth'
import { PendingStoreApplicationsCountQuery } from '../applicationReview/operations'
import { DASHBOARD_SCREENS, screenRoute } from './screens'

/** Storefront features: the header's "Ir a la tienda" link covers them, so they are not dashboard screens. */
const STOREFRONT_GROUP = 'tienda'

const byOrder = (a: MenuNode, b: MenuNode) => a.order - b.order

function itemClass({ isActive }: { isActive: boolean }) {
  return `flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
    isActive ? 'bg-ink text-canvas' : 'text-text hover:bg-canvas-soft'
  }`
}

const PENDING_APPLICATIONS_ITEM = 'solicitudes-tiendas'
const PENDING_POLL_MS = 60_000

/** How many store applications wait for a decision; nothing is shown at zero or while the count is unavailable. */
function PendingCount() {
  const { t } = useTranslation()
  const { data, refetch } = useQuery(PendingStoreApplicationsCountQuery, { fetchPolicy: 'cache-and-network' })
  // Polls only while the tab is visible, and refreshes as soon as it becomes visible again.
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) void refetch().catch(() => undefined)
    }
    const timer = window.setInterval(refresh, PENDING_POLL_MS)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [refetch])
  const count = data?.pendingStoreApplicationsCount ?? 0
  if (count <= 0) return null
  return (
    <span className="ml-auto inline-block min-w-6 rounded-full bg-negative px-2 py-0.5 text-center text-xs font-medium text-white" aria-label={t('applicationReview.pendingBadge', { count })}>
      {count}
    </span>
  )
}

function MenuItems({ items }: { items: MenuNode[] }) {
  const { t } = useTranslation()
  const screens = new Map(DASHBOARD_SCREENS.map(screen => [screen.id, screen]))
  return (
    <ul className="flex flex-col gap-1">
      {[...items].sort(byOrder).map((item) => {
        const children = item.children ?? []
        if (children.length > 0) {
          const supportedChildren = children.filter(child => screens.has(child.id))
          if (supportedChildren.length === 0) return null
          return (
            <li key={item.id}>
              <h2 className="px-3 pt-4 pb-1 text-xs font-medium text-body">{menuTitle(t, item)}</h2>
              <MenuItems items={supportedChildren} />
            </li>
          )
        }
        const screen = screens.get(item.id)
        if (!screen) return null
        return (
          <li key={item.id}>
            <NavLink className={itemClass} to={screenRoute(screen)}>
              <span>{menuTitle(t, item)}</span>
              {item.id === PENDING_APPLICATIONS_ITEM && <PendingCount />}
              {!screen.implemented && <span className="badge badge-warning ml-auto">{t('dashboard.comingSoon')}</span>}
            </NavLink>
          </li>
        )
      })}
    </ul>
  )
}

/** The user's menu as groups (headings) and items (links), without the storefront group. */
function SidebarNav() {
  const { t } = useTranslation()
  const { menu } = useAuth()
  const items = menu.filter((node) => node.id !== STOREFRONT_GROUP)
  return (
    <nav aria-label={t('dashboard.menuLabel')} className="p-3 md:p-4">
      <MenuItems items={items} />
    </nav>
  )
}

export default SidebarNav
