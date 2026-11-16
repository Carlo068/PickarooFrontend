import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router'
import { menuRoute, menuTitle } from '../auth/menu'
import type { MenuNode } from '../auth/menu'
import { useAuth } from '../auth/useAuth'

/** Storefront features: the header's "Ir a la tienda" link covers them, so they are not dashboard screens. */
const STOREFRONT_GROUP = 'tienda'

const byOrder = (a: MenuNode, b: MenuNode) => a.order - b.order

function itemClass({ isActive }: { isActive: boolean }) {
  return `block rounded-lg px-3 py-2 text-sm hover:bg-(--pickaroo-surface) hover:text-(--pickaroo-orange) ${
    isActive ? 'bg-(--pickaroo-surface) font-bold text-(--pickaroo-coral)' : ''
  }`
}

function MenuItems({ items }: { items: MenuNode[] }) {
  const { t } = useTranslation()
  return (
    <ul className="flex flex-col gap-1">
      {[...items].sort(byOrder).map((item) => {
        const route = menuRoute(item.path)
        const children = item.children ?? []
        if (children.length > 0) {
          return (
            <li key={item.id}>
              <h2 className="px-3 pt-3 pb-1 text-xs font-bold tracking-wide text-(--pickaroo-muted) uppercase">{menuTitle(t, item)}</h2>
              <MenuItems items={children} />
            </li>
          )
        }
        if (!route) return null
        return (
          <li key={item.id}>
            <NavLink className={itemClass} to={route} end>{menuTitle(t, item)}</NavLink>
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
    <nav aria-label={t('dashboard.menuLabel')} className="p-3">
      <MenuItems items={items} />
    </nav>
  )
}

export default SidebarNav
