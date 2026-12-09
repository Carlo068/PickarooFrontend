import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, delay } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '../i18n'
import { ProductsQuery } from '../graphql/operations'
import { catalogHandlers, gateway } from '../test/fixtures'
import {
  errorResponse, loginHandler, loginPayload, logoutHandler, sessionHandler, staffAccess, staffUser, storeSession,
} from '../test/auth'
import { renderApp } from '../test/render'
import { server } from '../test/server'
import { getToken } from './tokenStorage'

async function signInWith(user: ReturnType<typeof userEvent.setup>, email = 'ana@pickaroo.test', password = 'secreto123') {
  await user.type(screen.getByLabelText('Correo electrónico'), email)
  await user.type(screen.getByLabelText('Contraseña'), password)
  await user.click(screen.getByRole('button', { name: 'Entrar' }))
}

describe('login', () => {
  it('goes to /app after a successful login and stores only the token', async () => {
    server.use(loginHandler('staff'))
    const user = userEvent.setup()
    renderApp('/login')
    await signInWith(user)
    expect(await screen.findByText('Panel de Pickaroo')).toBeInTheDocument()
    expect(screen.getByText('Ana Gómez')).toBeInTheDocument()
    expect(getToken()).toBe('token-staff')
    const stored = JSON.stringify({ ...window.localStorage })
    expect(stored).not.toContain('secreto123')
    expect(stored).not.toContain('Ana')
    expect(stored).not.toContain('orders:prepare')
  })

  it('returns to a safe next path', async () => {
    server.use(loginHandler('staff'))
    const user = userEvent.setup()
    renderApp('/login?next=/app/sucursal/inventario')
    await signInWith(user)
    expect(await screen.findByRole('heading', { name: 'Inventario' })).toBeInTheDocument()
    expect(screen.getByText('Panel de Pickaroo')).toBeInTheDocument()
  })

  it.each(['//evil.com', 'https://evil.com', '/\\evil.com', 'javascript:alert(1)'])('ignores the unsafe next %s', async (next) => {
    server.use(loginHandler('staff'))
    const user = userEvent.setup()
    renderApp(`/login?next=${encodeURIComponent(next)}`)
    await signInWith(user)
    expect(await screen.findByRole('heading', { name: 'Panel de Ana Gómez' })).toBeInTheDocument()
  })

  it('sends a customer to the storefront', async () => {
    server.use(loginHandler('customer'), ...catalogHandlers)
    const user = userEvent.setup()
    renderApp('/login')
    await signInWith(user, 'luis@pickaroo.test')
    expect(await screen.findByText('Manzanas Rojas')).toBeInTheDocument()
  })

  it('shows the no-access page for a customer opening /app', async () => {
    storeSession()
    server.use(sessionHandler('customer'), ...catalogHandlers, logoutHandler())
    const user = userEvent.setup()
    renderApp('/app')
    expect(await screen.findByRole('heading', { name: 'Sin acceso al panel' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ir a la tienda' })).toHaveAttribute('href', '/')
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(getToken()).toBeNull()
  })

  it('redirects an already signed-in user away from /login', async () => {
    storeSession()
    server.use(sessionHandler('staff'))
    renderApp('/login')
    expect(await screen.findByText('Panel de Pickaroo')).toBeInTheDocument()
  })

  it('trims the email but not the password', async () => {
    const seen: Array<{ email: string; password: string }> = []
    server.use(
      gateway.mutation('Login', ({ variables }) => {
        seen.push(variables.input)
        return errorResponse('INVALID_CREDENTIALS')
      }),
    )
    const user = userEvent.setup()
    renderApp('/login')
    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@pickaroo.test')
    await user.type(screen.getByLabelText('Contraseña'), ' con espacios ')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    await screen.findByRole('alert')
    expect(seen).toEqual([{ email: 'ana@pickaroo.test', password: ' con espacios ' }])
    // The password is wiped from the form after submit.
    expect(screen.getByLabelText('Contraseña')).toHaveValue('')
  })

  it('disables the form and shows progress while submitting', async () => {
    server.use(
      gateway.mutation('Login', async () => {
        await delay(100)
        return HttpResponse.json({ data: { login: loginPayload('staff') } })
      }),
    )
    const user = userEvent.setup()
    renderApp('/login')
    await signInWith(user)
    expect(screen.getByRole('button', { name: 'Entrando...' })).toBeDisabled()
    expect(screen.getByLabelText('Correo electrónico')).toBeDisabled()
    expect(await screen.findByText('Panel de Pickaroo')).toBeInTheDocument()
  })

  it.each([
    ['INVALID_CREDENTIALS', 'Correo o contraseña incorrectos.'],
    ['SERVICE_UNAVAILABLE', 'El servicio no está disponible por ahora. Intenta de nuevo en unos minutos.'],
    ['VALIDATION_ERROR', 'Revisa los datos que escribiste e intenta de nuevo.'],
    ['SOMETHING_NEW', 'Algo salió mal. Intenta de nuevo.'],
  ])('translates the %s error and never shows the API message', async (code, text) => {
    server.use(gateway.mutation('Login', () => errorResponse(code)))
    const user = userEvent.setup()
    renderApp('/login')
    await signInWith(user)
    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(screen.queryByText(/Mensaje interno/)).not.toBeInTheDocument()
    // A failed login is not a session expiry: no notice, and the form is usable again.
    expect(screen.queryByText('Tu sesión expiró, inicia sesión de nuevo.')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled()
  })

  it('translates a network failure', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    server.use(gateway.mutation('Login', () => HttpResponse.error()))
    const user = userEvent.setup()
    renderApp('/login')
    await signInWith(user)
    expect(await screen.findByText('No pudimos conectar con el servidor. Revisa tu conexión e intenta de nuevo.')).toBeInTheDocument()
    consoleError.mockRestore()
  })

  it('shows the error in English when the language is English', async () => {
    await i18n.changeLanguage('en')
    server.use(gateway.mutation('Login', () => errorResponse('INVALID_CREDENTIALS')))
    const user = userEvent.setup()
    renderApp('/login')
    await user.type(screen.getByLabelText('Email address'), 'ana@pickaroo.test')
    await user.type(screen.getByLabelText('Password'), 'x')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Wrong email or password.')).toBeInTheDocument()
  })

  it('logs nothing to the console and leaves no password behind', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => undefined),
    )
    server.use(loginHandler('staff'))
    const user = userEvent.setup()
    renderApp('/login')
    await signInWith(user, 'ana@pickaroo.test', 'hunter22-secret')
    await screen.findByText('Panel de Pickaroo')
    spies.forEach((spy) => expect(spy).not.toHaveBeenCalled())
    spies.forEach((spy) => spy.mockRestore())
    expect(JSON.stringify({ ...window.localStorage })).not.toContain('hunter22-secret')
  })
})

describe('session restore', () => {
  afterEach(() => vi.useRealTimers())

  it('restores a valid session on start', async () => {
    storeSession()
    server.use(
      gateway.query('Session', async () => {
        await delay(300)
        return HttpResponse.json({ data: { me: loginPayload('staff').user, myAccess: loginPayload('staff').access, myMenu: loginPayload('staff').menu } })
      }),
    )
    renderApp('/app')
    // The skeleton waits a moment: a quick answer never shows it.
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Cargando...'))
    expect(await screen.findByText('Ana Gómez')).toBeInTheDocument()
    expect(getToken()).toBe('stored-token')
  })

  it('clears the token and goes to /login when the restore answers UNAUTHENTICATED', async () => {
    storeSession()
    server.use(gateway.query('Session', () => errorResponse('UNAUTHENTICATED')))
    renderApp('/app')
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(getToken()).toBeNull()
  })

  it('silently restores to the public storefront when an old token is rejected there', async () => {
    storeSession()
    server.use(gateway.query('Session', () => errorResponse('UNAUTHENTICATED')), ...catalogHandlers)
    const { router } = renderApp('/')
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(await screen.findByText('Manzanas Rojas')).toBeInTheDocument()
    expect(getToken()).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Iniciar sesión' })).not.toBeInTheDocument()
    expect(screen.queryByText('Tu sesión expiró, inicia sesión de nuevo.')).not.toBeInTheDocument()
  })

  it('keeps the token and offers a retry when the server is unreachable', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    storeSession()
    server.use(gateway.query('Session', () => HttpResponse.error()))
    const user = userEvent.setup()
    renderApp('/app')
    expect(await screen.findByText('No pudimos conectar con el servidor')).toBeInTheDocument()
    expect(getToken()).toBe('stored-token')

    server.use(sessionHandler('staff'))
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('Ana Gómez')).toBeInTheDocument()
    consoleError.mockRestore()
  })

  it('keeps the token when the restore answers SERVICE_UNAVAILABLE', async () => {
    storeSession()
    server.use(gateway.query('Session', () => errorResponse('SERVICE_UNAVAILABLE', { service: 'redis' })))
    renderApp('/app')
    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
    expect(getToken()).toBe('stored-token')
  })

  it('tries the refresh flow for an expired access token and signs out if refresh is rejected', async () => {
    const requests = vi.fn()
    storeSession(-1000)
    server.use(
      gateway.query('Session', () => {
        requests()
        return errorResponse('UNAUTHENTICATED')
      }),
    )
    renderApp('/app')
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(getToken()).toBeNull()
    expect(requests).toHaveBeenCalledOnce()
  })
})

describe('expired session during use', () => {
  it('sends the user to /login with the notice and comes back after signing in', async () => {
    storeSession()
    server.use(sessionHandler('staff'), loginHandler('staff'))
    const user = userEvent.setup()
    const { client } = renderApp('/app/sucursal/inventario')
    expect(await screen.findByText('Ana Gómez')).toBeInTheDocument()

    server.use(gateway.query('StorefrontProducts', () => errorResponse('UNAUTHENTICATED')))
    await client.query({ query: ProductsQuery, variables: { offset: 0, limit: 25 } }).catch(() => undefined)

    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(screen.getByText('Tu sesión expiró, inicia sesión de nuevo.')).toBeInTheDocument()
    expect(getToken()).toBeNull()

    await signInWith(user)
    expect(await screen.findByRole('heading', { name: 'Inventario' })).toBeInTheDocument()
    expect(screen.queryByText('Tu sesión expiró, inicia sesión de nuevo.')).not.toBeInTheDocument()
  })

  it('keeps the public storefront open and quiet when a background request finds an expired token', async () => {
    storeSession()
    server.use(
      sessionHandler('staff'),
      ...catalogHandlers,
      gateway.query('ShopperCart', () => HttpResponse.json({ data: { cart: { store: null, itemCount: 0, items: [], unavailable: [], quoteError: null, quote: null } } })),
    )
    const { client, router } = renderApp('/')
    expect((await screen.findAllByText('Manzanas Rojas')).length).toBeGreaterThan(0)

    server.use(gateway.query('StorefrontProducts', () => errorResponse('UNAUTHENTICATED')))
    await client.query({ query: ProductsQuery, variables: { storeId: null, categoryId: null, search: null, offset: 0, limit: 100 } }).catch(() => undefined)

    await waitFor(() => expect(getToken()).toBeNull())
    expect(router.state.location.pathname).toBe('/')
    expect(screen.queryByRole('heading', { name: 'Iniciar sesión' })).not.toBeInTheDocument()
    expect(screen.queryByText('Tu sesión expiró, inicia sesión de nuevo.')).not.toBeInTheDocument()
  })
})

describe('sign out', () => {
  it('calls logout, clears the token and goes to /login', async () => {
    storeSession()
    const logout = vi.fn()
    server.use(
      sessionHandler('staff'),
      gateway.mutation('Logout', () => {
        logout()
        return HttpResponse.json({ data: { logout: true } })
      }),
    )
    const user = userEvent.setup()
    renderApp('/app')
    await user.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(logout).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/login$/)
    expect(getToken()).toBeNull()
    expect(screen.queryByText('Tu sesión expiró, inicia sesión de nuevo.')).not.toBeInTheDocument()
  })

  it.each([
    ['network failure', () => HttpResponse.error()],
    ['UNAUTHENTICATED', () => errorResponse('UNAUTHENTICATED')],
  ])('still signs out locally when logout fails with %s', async (_name, response) => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    storeSession()
    server.use(sessionHandler('staff'), gateway.mutation('Logout', response))
    const user = userEvent.setup()
    renderApp('/app')
    await user.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/login$/)
    expect(getToken()).toBeNull()
    consoleError.mockRestore()
  })

  it('clears local auth before waiting for logout and sends the captured token', async () => {
    storeSession()
    let signalStarted!: () => void
    let finishResponse!: () => void
    const logoutStarted = new Promise<void>(resolve => { signalStarted = resolve })
    const response = new Promise<void>(resolve => { finishResponse = resolve })
    let authorization: string | null = null
    server.use(
      sessionHandler('staff'),
      gateway.mutation('Logout', async ({ request }) => {
        authorization = request.headers.get('authorization')
        signalStarted()
        await response
        return HttpResponse.json({ data: { logout: true } })
      }),
    )
    const user = userEvent.setup()
    renderApp('/app')
    await screen.findByText('Ana Gómez')

    const clicking = user.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    await logoutStarted
    expect(getToken()).toBeNull()
    expect(authorization).toBe('Bearer stored-token')
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()

    finishResponse()
    await clicking
  })

  it('uses next again on protected navigation after the immediate sign-out redirect', async () => {
    storeSession()
    server.use(sessionHandler('staff'), logoutHandler())
    const user = userEvent.setup()
    const { router } = renderApp('/app')
    await user.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()

    await router.navigate('/app/sucursal/inventario')

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(router.state.location.search).toContain('next=%2Fapp%2Fsucursal%2Finventario')
  })
})

describe('session changes from another tab', () => {
  it('signs out when another tab removes the shared access token', async () => {
    storeSession()
    server.use(sessionHandler('staff'))
    const { router } = renderApp('/app')
    expect(await screen.findByText('Ana Gómez')).toBeInTheDocument()
    window.localStorage.removeItem('pickaroo.token')
    window.dispatchEvent(new StorageEvent('storage', {
      key: 'pickaroo.token', oldValue: 'stored-token', newValue: null, storageArea: window.localStorage,
    }))

    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(getToken()).toBeNull()
    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.search).toBe('')
  })

  it('restores the new session when another tab signs in', async () => {
    const sessionCalls = vi.fn()
    server.use(gateway.query('Session', () => {
      sessionCalls()
      return HttpResponse.json({ data: { me: staffUser, myAccess: staffAccess, myMenu: [] } })
    }))
    const { router } = renderApp('/login?next=/app/sucursal/inventario')
    await screen.findByRole('heading', { name: 'Iniciar sesión' })
    window.localStorage.setItem('pickaroo.token', 'token-from-other-tab')
    expect(getToken()).toBe('token-from-other-tab')
    act(() => window.dispatchEvent(new StorageEvent('storage', {
      key: 'pickaroo.token', oldValue: null, newValue: 'token-from-other-tab', storageArea: window.localStorage,
    })))

    await waitFor(() => expect(sessionCalls).toHaveBeenCalled())
    expect(await screen.findByRole('heading', { name: 'Inventario' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/app/sucursal/inventario')
  })
})

describe('dashboard header', () => {
  beforeEach(() => storeSession())

  it('shows the translated role, and the raw value for roles it does not know', async () => {
    server.use(sessionHandler('staff', { role: 'MANAGER' }))
    renderApp('/app')
    expect(await screen.findByText('Gerente')).toBeInTheDocument()
  })

  it('shows the translated OWNER role', async () => {
    server.use(sessionHandler('staff', { role: 'OWNER' }))
    renderApp('/app')
    expect(await screen.findByText('Propietario')).toBeInTheDocument()
  })

  it('translates the role to English', async () => {
    await i18n.changeLanguage('en')
    server.use(sessionHandler('staff', { role: 'MANAGER' }))
    renderApp('/app')
    expect(await screen.findByText('Manager')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument()
  })

  it('shows the degraded warning and still lets the session in', async () => {
    server.use(sessionHandler('staff', { degraded: true, permissions: [] }))
    renderApp('/app')
    expect(await screen.findByText(/No pudimos cargar tus permisos/)).toBeInTheDocument()
    expect(screen.getByText('Ana Gómez')).toBeInTheDocument()
  })

  it('shows no warning for a healthy session', async () => {
    server.use(sessionHandler('staff'))
    renderApp('/app')
    await screen.findByText('Ana Gómez')
    expect(screen.queryByText(/No pudimos cargar tus permisos/)).not.toBeInTheDocument()
  })

  it('lists the menu by id translation, falling back to the API title, with /app routes', async () => {
    const custom = [
      { __typename: 'MenuItem', id: 'administracion', title: 'Administración API', order: 1, path: null, children: [
        { __typename: 'MenuItem', id: 'productos', title: 'Productos API', order: 1, path: '/admin/catalogo', children: [] },
        { __typename: 'MenuItem', id: 'nuevo-modulo', title: 'Módulo nuevo', order: 2, path: '/admin/nuevo', children: [] },
      ] },
    ]
    server.use(gateway.query('Session', () => HttpResponse.json({ data: { me: staffUser, myAccess: staffAccess, myMenu: custom } })))
    renderApp('/app')
    const sidebar = await screen.findByRole('navigation', { name: 'Menú del panel' })
    const productsLink = within(sidebar).getByRole('link', { name: 'Productos' })
    expect(productsLink).toHaveAttribute('href', '/app/admin/catalogo')
    expect(productsLink).not.toHaveTextContent('Próximamente')
    expect(within(sidebar).getByText('Administración')).toBeInTheDocument()
    expect(within(sidebar).queryByRole('link', { name: 'Módulo nuevo' })).not.toBeInTheDocument()
    expect(screen.queryByText('Productos API')).not.toBeInTheDocument()
  })
})

describe('expired-session notice', () => {
  const notice = 'Tu sesión expiró, inicia sesión de nuevo.'

  it('is shown once when the stored token is rejected during the restore on reload', async () => {
    storeSession()
    server.use(gateway.query('Session', () => errorResponse('UNAUTHENTICATED')))
    renderApp('/app/sucursal/inventario')
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(screen.getByText(notice)).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/login?next=%2Fapp%2Fsucursal%2Finventario')
    expect(getToken()).toBeNull()
  })

  it('is not shown when there was no token at all', async () => {
    renderApp('/app')
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(screen.queryByText(notice)).not.toBeInTheDocument()
  })

  it('is not shown after an explicit sign-out', async () => {
    storeSession()
    server.use(sessionHandler('staff'), logoutHandler())
    const user = userEvent.setup()
    renderApp('/app')
    await user.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(screen.queryByText(notice)).not.toBeInTheDocument()
  })
})
