import { menuRoute } from '../auth/menu'

/** A dashboard screen: `id` is the API menu item id (it names the `menu.<id>` title), `path` the API menu path. */
export interface DashboardScreen {
  id: string
  path: string
  permission: string
}

/** The one place that pairs each dashboard screen with its permission; routes and the home cards read it. */
export const DASHBOARD_SCREENS: readonly DashboardScreen[] = [
  { id: 'pedidos-sucursal', path: '/sucursal/pedidos', permission: 'orders:prepare' },
  { id: 'inventario', path: '/sucursal/inventario', permission: 'stock:manage' },
  { id: 'entregas', path: '/reparto/entregas', permission: 'orders:deliver' },
  { id: 'productos', path: '/admin/catalogo', permission: 'catalog:manage' },
  { id: 'reportes', path: '/admin/reportes', permission: 'reports:view' },
  { id: 'sucursales', path: '/admin/sucursales', permission: 'stores:manage' },
  { id: 'usuarios', path: '/admin/usuarios', permission: 'users:manage' },
  { id: 'auditoria', path: '/admin/auditoria', permission: 'audit:view' },
]

/** The `/app/...` URL of a screen. */
export function screenRoute(screen: DashboardScreen): string {
  return menuRoute(screen.path) as string
}

/** The screens a user may open, in list order. */
export function allowedScreens(permissions: readonly string[]): DashboardScreen[] {
  return DASHBOARD_SCREENS.filter((screen) => permissions.includes(screen.permission))
}
