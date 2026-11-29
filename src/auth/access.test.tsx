import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { createApolloClient } from '../graphql/client'
import { ApolloProvider } from '@apollo/client/react'
import { CombinedGraphQLErrors } from '@apollo/client/errors'
import i18n from '../i18n'
import { errorKey, errorMessage } from '../graphql/errors'
import { hasDashboardAccess, landingPath, safeNextPath } from './access'
import { AuthProvider } from './AuthProvider'
import { menuRoute, menuTitle } from './menu'
import RequirePermission from './RequirePermission'
import { sessionHandler, storeSession } from '../test/auth'
import { server } from '../test/server'

describe('menuRoute', () => {
  it('prefixes API paths with /app and maps containers to null', () => {
    expect(menuRoute('/admin/catalogo')).toBe('/app/admin/catalogo')
    expect(menuRoute('/sucursal/pedidos')).toBe('/app/sucursal/pedidos')
    expect(menuRoute('admin/x')).toBe('/app/admin/x')
    expect(menuRoute(null)).toBeNull()
    expect(menuRoute(undefined)).toBeNull()
    expect(menuRoute('')).toBeNull()
  })
})

describe('menuTitle', () => {
  it('translates known ids in both languages and falls back to the API title', async () => {
    expect(menuTitle(i18n.t, { id: 'mis-pedidos', title: 'API' })).toBe('Mis pedidos')
    expect(menuTitle(i18n.t, { id: 'otro', title: 'Título del API' })).toBe('Título del API')
    await i18n.changeLanguage('en')
    expect(menuTitle(i18n.t, { id: 'auditoria', title: 'API' })).toBe('Audit')
  })
})

describe('safeNextPath and landingPath', () => {
  it('accepts only internal single-slash paths', () => {
    expect(safeNextPath('/app/admin?x=1')).toBe('/app/admin?x=1')
    for (const bad of ['//evil.com', 'https://evil.com', '/\\evil.com', 'evil.com', '', null, undefined, '/\t/evil.com']) {
      expect(safeNextPath(bad)).toBeNull()
    }
  })

  it('lands on /app for dashboard users, / for customers, or on a safe next', () => {
    const staff = { permissions: ['orders:read'] }
    const customer = { permissions: [] }
    expect(hasDashboardAccess(staff)).toBe(true)
    expect(hasDashboardAccess(customer)).toBe(false)
    expect(hasDashboardAccess(null)).toBe(false)
    expect(landingPath(staff, null)).toBe('/app')
    expect(landingPath(customer, null)).toBe('/')
    expect(landingPath(customer, '/app/x')).toBe('/app/x')
    expect(landingPath(staff, '//evil.com')).toBe('/app')
  })
})

describe('errorMessage', () => {
  it('translates by extensions.code, falls back to UNKNOWN and NETWORK', async () => {
    const withCode = (code: string) => new CombinedGraphQLErrors({ data: null, errors: [{ message: 'x', extensions: { code } }] })
    expect(errorMessage(withCode('INVALID_CREDENTIALS'))).toBe('Usuario, correo o contraseña incorrectos.')
    expect(errorMessage(withCode('NOPE'))).toBe('Algo salió mal. Intenta de nuevo.')
    expect(errorKey(new TypeError('Failed to fetch'))).toBe('errors.NETWORK')
    expect(errorKey(undefined)).toBe('errors.UNKNOWN')
    await i18n.changeLanguage('en')
    expect(errorMessage(withCode('FORBIDDEN'))).toBe("You don't have permission to do this.")
  })
})

function renderGuard(permission: string, anyOf?: string[]) {
  return render(
    <ApolloProvider client={createApolloClient('http://localhost:4000/')}>
      <MemoryRouter>
        <AuthProvider>
          <RequirePermission permission={permission} anyOf={anyOf}>
            <p>Pantalla secreta</p>
          </RequirePermission>
        </AuthProvider>
      </MemoryRouter>
    </ApolloProvider>,
  )
}

describe('RequirePermission', () => {
  it('renders the children when the permission is held, or one of anyOf', async () => {
    storeSession()
    server.use(sessionHandler('staff'))
    const { unmount } = renderGuard('orders:prepare')
    expect(await screen.findByText('Pantalla secreta')).toBeInTheDocument()
    unmount()
    renderGuard('users:manage', ['stock:manage'])
    expect(await screen.findByText('Pantalla secreta')).toBeInTheDocument()
  })

  it('shows the translated panel when the permission is missing', async () => {
    storeSession()
    server.use(sessionHandler('staff', { role: 'ADMIN' }))
    renderGuard('users:manage', ['audit:view'])
    // Having the ADMIN role name does not matter: only permissions decide.
    expect(await screen.findByText('No tienes permiso para ver esta página')).toBeInTheDocument()
    expect(screen.queryByText('Pantalla secreta')).not.toBeInTheDocument()
  })
})
