import { HttpResponse } from 'msw'
import { setToken } from '../auth/tokenStorage'
import { gateway } from './fixtures'

const stores = [{ __typename: 'Store', id: 's1', name: 'Centro' }]

export const staffUser = { __typename: 'User', id: 'u1', name: 'Ana Gómez', email: 'ana@pickaroo.test', role: 'MANAGER' }
export const staffAccess = {
  __typename: 'Access', userId: 'u1', role: 'MANAGER', permissions: ['products:write', 'orders:read'], stores, degraded: false,
}
export const customerUser = { __typename: 'User', id: 'u2', name: 'Luis Pérez', email: 'luis@pickaroo.test', role: 'CUSTOMER' }
export const customerAccess = { __typename: 'Access', userId: 'u2', role: 'CUSTOMER', permissions: [] as string[], stores: [], degraded: false }

export const menu = [
  { __typename: 'MenuItem', id: 'tienda', title: 'Tienda API', order: 1, path: '/tienda', children: [] },
  {
    __typename: 'MenuItem', id: 'administracion', title: 'Administración API', order: 2, path: null,
    children: [
      { __typename: 'MenuItem', id: 'catalogo', title: 'Catálogo API', order: 1, path: '/admin/catalogo', children: [] },
      { __typename: 'MenuItem', id: 'nuevo-modulo', title: 'Módulo nuevo', order: 2, path: '/admin/nuevo', children: [] },
    ],
  },
]

export type Kind = 'staff' | 'customer'

function identity(kind: Kind) {
  return kind === 'staff' ? { user: staffUser, access: staffAccess } : { user: customerUser, access: customerAccess }
}

export function loginPayload(kind: Kind = 'staff') {
  return { __typename: 'AuthPayload', token: `token-${kind}`, expiresIn: 3600, ...identity(kind), menu }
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
    return HttpResponse.json({ data: { me: user, myAccess: { ...access, ...accessOverrides }, myMenu: menu } })
  })

export const logoutHandler = () => gateway.mutation('Logout', () => HttpResponse.json({ data: { logout: true } }))

/** Stores a valid session token, as if the user had signed in before reloading. */
export function storeSession(expiresInMs = 3_600_000) {
  setToken('stored-token')
  window.localStorage.setItem('pickaroo.tokenExpiresAt', String(Date.now() + expiresInMs))
}
