import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { menuRoute, menuTitle } from '../../auth/menu'
import type { MenuNode } from '../../auth/menu'
import { useAuth } from '../../auth/useAuth'
import { useDocumentTitle } from '../../i18n/useDocumentTitle'

/** Plain placeholder list of the user's menu until the sidebar (PIC-87) replaces it. */
function MenuList({ items }: { items: MenuNode[] }) {
  const { t } = useTranslation()
  return (
    <ul className="ml-4 list-disc">
      {[...items].sort((a, b) => a.order - b.order).map((item) => {
        const route = menuRoute(item.path)
        return (
          <li key={item.id}>
            {route ? <Link className="hover:text-(--pickaroo-orange)" to={route}>{menuTitle(t, item)}</Link> : menuTitle(t, item)}
            {item.children && item.children.length > 0 && <MenuList items={item.children} />}
          </li>
        )
      })}
    </ul>
  )
}

function DashboardHome() {
  const { t } = useTranslation()
  const { menu } = useAuth()
  useDocumentTitle('meta.dashboardTitle')
  return (
    <div className="flex flex-col gap-4">
      <p>{t('dashboard.underConstruction')}</p>
      {menu.length > 0 && (
        <nav aria-label={t('dashboard.menuLabel')}>
          <MenuList items={menu} />
        </nav>
      )}
    </div>
  )
}

export default DashboardHome
