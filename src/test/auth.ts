import { HttpResponse } from 'msw'
import { setToken } from '../auth/tokenStorage'
import { gateway } from './fixtures'

const centro = { __typename: 'Store', id: 's1', name: 'Centro' }
const norte = { __typename: 'Store', id: 's2', name: 'Norte' }

function user(id: string, name: string, role: string) {
  return { __typename: 'User', id, name, email: `${id}@pickaroo.test`, role }
}
function access(userId: string, role: string, permissions: string[], stores: unknown[] = [centro]) {
  return { __typename: 'Access', userId, role, permissions, stores, degraded: false }
}
type Item = { id: string; title: string; order: number; path: string }
const leaf = (id: string, title: string, order: number, path: string): Item & { __typename: string; children: never[] } =>
  ({ __typename: 'MenuItem', id, title, order, path, children: [] })
const group = (id: string, title: string, order: number, children: ReturnType<typeof leaf>[]) =>
  ({ __typename: 'MenuItem', id, title, order, path: null, children })

// The API menu as each role receives it (every non-customer also gets the storefront group).
const tienda = group('tienda', 'Tienda', 1, [
  leaf('catalogo', 'Catálogo', 1, '/catalogo'),
  leaf('carrito', 'Mi carrito', 2, '/carrito'),
  leaf('mis-pedidos', 'Mis pedidos', 3, '/mis-pedidos'),
  leaf('mis-listas', 'Mis listas', 4, '/mis-listas'),
])
const sucursal = group('sucursal', 'Sucursal', 2, [
  leaf('pedidos-sucursal', 'Pedidos de la sucursal', 1, '/sucursal/pedidos'),
  leaf('inventario', 'Inventario', 2, '/sucursal/inventario'),
])
const ownerSucursal = group('sucursal', 'Sucursal', 2, [
  leaf('pedidos-sucursal', 'Pedidos de la sucursal', 1, '/sucursal/pedidos'),
  leaf('inventario', 'Inventario', 2, '/sucursal/inventario'),
  leaf('personal', 'Mi personal', 3, '/sucursal/personal'),
  leaf('sucursales-owner', 'Configuración de sucursal', 4, '/sucursal/sucursales'),
  leaf('pagos', 'Pagos', 5, '/sucursal/pagos'),
])
const reparto = group('reparto', 'Reparto', 3, [leaf('entregas', 'Entregas', 1, '/reparto/entregas')])
const adminItems = [
  leaf('productos', 'Productos y paquetes', 1, '/admin/catalogo'),
  leaf('reportes', 'Reportes', 2, '/admin/reportes'),
  leaf('sucursales', 'Sucursales', 3, '/admin/sucursales'),
  leaf('usuarios', 'Usuarios y roles', 4, '/admin/usuarios'),
  leaf('auditoria', 'Auditoría', 5, '/admin/auditoria'),
  leaf('solicitudes-tiendas', 'Solicitudes de tiendas', 6, '/admin/solicitudes'),
]

export const staffUser = user('u1', 'Ana Gómez', 'STAFF')
export const staffAccess = access('u1', 'STAFF', ['orders:prepare', 'stock:manage'])
export const customerUser = user('u2', 'Luis Pérez', 'CUSTOMER')
export const customerAccess = access('u2', 'CUSTOMER', [], [])
export const deliveryUser = user('u3', 'Dani Ruiz', 'DELIVERY')
export const deliveryAccess = access('u3', 'DELIVERY', ['orders:deliver'])
export const adminUser = user('u4', 'Rosa Admin', 'ADMIN')
export const adminAccess = access(
  'u4', 'ADMIN',
  ['orders:prepare', 'stock:manage', 'orders:deliver', 'catalog:manage', 'reports:view', 'stores:manage', 'staff:manage', 'users:manage', 'audit:view', 'store_applications:review', 'scope:all_stores'],
  [],
)
export const ownerUser = user('u5', 'Propietario', 'OWNER')
export const ownerAccess = access('u5', 'OWNER', ['staff:manage'], [centro])
export const allStores = [centro, norte, { __typename: 'Store', id: 's3', name: 'Sur' }]

export const menus = {
  staff: [tienda, sucursal],
  customer: [tienda],
  delivery: [tienda, reparto],
  admin: [tienda, ownerSucursal, reparto, group('administracion', 'Administración', 4, adminItems)],
  owner: [tienda, ownerSucursal],
}

export type Kind = 'staff' | 'customer' | 'delivery' | 'admin' | 'owner'

function identity(kind: Kind) {
  switch (kind) {
    case 'staff': return { user: staffUser, access: staffAccess }
    case 'customer': return { user: customerUser, access: customerAccess }
    case 'delivery': return { user: deliveryUser, access: deliveryAccess }
    case 'admin': return { user: adminUser, access: adminAccess }
    case 'owner': return { user: ownerUser, access: ownerAccess }
  }
}

export function loginPayload(kind: Kind = 'staff') {
  return { __typename: 'AuthPayload', token: `token-${kind}`, expiresIn: 3600, refreshToken: `refresh-${kind}`, ...identity(kind), menu: menus[kind] }
}

/** A GraphQL error response in the shape the gateway sends: the `message` is Spanish and must never be shown. */
export function errorResponse(code: string, extensions: Record<string, unknown> = {}) {
  // Cast: msw types the body per operation, and an errors-only body is valid for all of them.
  const body = { errors: [{ message: 'Mensaje interno del API', extensions: { code, ...extensions } }] }
  return HttpResponse.json(body) as unknown as HttpResponse<undefined>
}

export const loginHandler = (kind: Kind = 'staff') =>
  gateway.mutation('Login', () => HttpResponse.json({ data: { login: loginPayload(kind) } }))

export const sessionHandler = (kind: Kind = 'staff', accessOverrides: Record<string, unknown> = {}) =>
  gateway.query('Session', () => {
    const { user, access } = identity(kind)
    return HttpResponse.json({ data: { me: user, myAccess: { ...access, ...accessOverrides }, myMenu: menus[kind] } })
  })

export const logoutHandler = () => gateway.mutation('Logout', () => HttpResponse.json({ data: { logout: true } }))

/** Stores a valid session token, as if the user had signed in before reloading. */
export function storeSession(expiresInMs = 3_600_000) {
  setToken('stored-token')
  window.sessionStorage.setItem('pickaroo.refreshToken', 'stored-refresh-token')
  window.localStorage.setItem('pickaroo.tokenExpiresAt', String(Date.now() + expiresInMs))
}
