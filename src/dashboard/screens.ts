import { menuRoute } from '../auth/menu'

/** A dashboard screen: `id` is the API menu item id (it names the `menu.<id>` title), `path` the API menu path. */
export interface DashboardScreen {
  id: string
  path: string
  permission: string
  implemented: boolean
}

/** The one place that pairs each dashboard screen with its permission; routes and the home cards read it. */
export const DASHBOARD_SCREENS: readonly DashboardScreen[] = [
  { id: 'pedidos-sucursal', path: '/sucursal/pedidos', permission: 'orders:prepare', implemented: true },
  { id: 'inventario', path: '/sucursal/inventario', permission: 'stock:manage', implemented: true },
  { id: 'personal', path: '/sucursal/personal', permission: 'staff:manage', implemented: true },
  { id: 'sucursales-owner', path: '/sucursal/sucursales', permission: 'staff:manage', implemented: true },
  { id: 'pagos', path: '/sucursal/pagos', permission: 'staff:manage', implemented: true },
  { id: 'entregas', path: '/reparto/entregas', permission: 'orders:deliver', implemented: true },
  { id: 'productos', path: '/admin/catalogo', permission: 'catalog:manage', implemented: true },
  { id: 'reportes', path: '/admin/reportes', permission: 'reports:view', implemented: true },
  { id: 'sucursales', path: '/admin/sucursales', permission: 'stores:manage', implemented: true },
  { id: 'usuarios', path: '/admin/usuarios', permission: 'users:manage', implemented: true },
  { id: 'auditoria', path: '/admin/auditoria', permission: 'audit:view', implemented: true },
  { id: 'solicitudes-tiendas', path: '/admin/solicitudes', permission: 'store_applications:review', implemented: true },
]

/** The `/app/...` URL of a screen. */
export function screenRoute(screen: DashboardScreen): string {
  return menuRoute(screen.path) as string
}

/** The screens a user may open, in list order. */
export function allowedScreens(permissions: readonly string[]): DashboardScreen[] {
  return DASHBOARD_SCREENS.filter((screen) => permissions.includes(screen.permission))
}
