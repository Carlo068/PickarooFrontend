import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, delay } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { LANGUAGE_STORAGE_KEY } from './i18n'
import { sessionHandler, storeSession } from './test/auth'
import { catalogHandlers, gateway } from './test/fixtures'
import { renderApp } from './test/render'
import { server } from './test/server'

describe('storefront', () => {
  it('renders products from the mocked products response with formatted MXN prices', async () => {
    server.use(...catalogHandlers)
    renderApp('/')
    expect(await screen.findByText('Manzanas Rojas')).toBeInTheDocument()
    expect(screen.getByText('Leche Entera')).toBeInTheDocument()
    expect(screen.getByText('-10%')).toBeInTheDocument()
    expect(screen.getByText(/90\.00/)).toBeInTheDocument()
    expect(screen.getByText(/25\.50/)).toBeInTheDocument()
    expect(screen.getByText('3 disponibles')).toBeInTheDocument()
    // The delivery/pickup buttons are named by their label, not by the emoji.
    expect(screen.getByRole('button', { name: 'Domicilio' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Pickup' })).toBeInTheDocument()
    // Products without imageUrl get a placeholder, products with one get an image.
    expect(screen.getAllByRole('img', { name: 'Sin imagen' })).toHaveLength(2)
    expect(screen.getByRole('img', { name: 'Manzanas Rojas' })).toHaveAttribute('src', 'https://img.test/manzanas.jpg')
  })

  it('builds the category pills from the categories query and filters by category', async () => {
    server.use(...catalogHandlers)
    const user = userEvent.setup()
    renderApp('/')
    await screen.findByText('Manzanas Rojas')
    await user.click(await screen.findByRole('button', { name: /Lácteos/ }))
    expect(screen.queryByText('Manzanas Rojas')).not.toBeInTheDocument()
    expect(screen.getByText('Leche Entera')).toBeInTheDocument()
    expect(screen.getByText('Yogurt Natural')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Todas/ }))
    expect(screen.getByText('Manzanas Rojas')).toBeInTheDocument()
  })

  it('shows an emoji for known icon names and a fallback for unknown or empty ones, never the raw name', async () => {
    server.use(
      gateway.query('StorefrontCategories', () => HttpResponse.json({ data: { categories: [
        { __typename: 'Category', id: 'k1', name: 'Carnes', icon: 'beef', sortOrder: 1 },
        { __typename: 'Category', id: 'k2', name: 'Rarezas', icon: 'mystery-icon', sortOrder: 2 },
        { __typename: 'Category', id: 'k3', name: 'Vacia', icon: '', sortOrder: 3 },
      ] } })),
      gateway.query('StorefrontProducts', () => HttpResponse.json({ data: { products: [] } })),
    )
    renderApp('/')
    const pill = async (name: RegExp) => (await screen.findByRole('button', { name })).querySelector('span') as HTMLElement
    const known = await pill(/Carnes/)
    expect(known).toHaveTextContent('🥩')
    expect(known).toHaveAttribute('aria-hidden', 'true')
    expect(await pill(/Rarezas/)).toHaveTextContent('✦')
    expect(await pill(/Vacia/)).toHaveTextContent('✦')
    expect(screen.queryByText(/beef|mystery-icon/)).not.toBeInTheDocument()
  })

  it('narrows the list with the search box and shows an empty state', async () => {
    server.use(...catalogHandlers)
    const user = userEvent.setup()
    renderApp('/')
    await screen.findByText('Manzanas Rojas')
    const box = screen.getByRole('textbox', { name: 'Buscar en catálogo' })
    await user.type(box, 'yogurt')
    expect(screen.getByText('Yogurt Natural')).toBeInTheDocument()
    expect(screen.queryByText('Leche Entera')).not.toBeInTheDocument()
    await user.clear(box)
    await user.type(box, 'zzz')
    expect(screen.getByText('No encontramos productos con esa búsqueda.')).toBeInTheDocument()
  })

  it('shows a loading state while the products load', async () => {
    server.use(
      gateway.query('StorefrontProducts', async () => {
        await delay(150)
        return HttpResponse.json({ data: { products: [] } })
      }),
      ...catalogHandlers,
    )
    renderApp('/')
    expect(await screen.findByText('Cargando productos...')).toBeInTheDocument()
    expect(await screen.findByText('Todavía no hay productos disponibles.')).toBeInTheDocument()
  })

  it('shows a friendly error with retry when the backend is down, and recovers', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    server.use(
      gateway.query('StorefrontCategories', () => HttpResponse.error()),
      gateway.query('StorefrontProducts', () => HttpResponse.error()),
    )
    const user = userEvent.setup()
    renderApp('/')
    expect(await screen.findByText('No pudimos cargar el catálogo')).toBeInTheDocument()

    server.use(...catalogHandlers)
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('Manzanas Rojas')).toBeInTheDocument()
    expect(screen.queryByText('No pudimos cargar el catálogo')).not.toBeInTheDocument()
    consoleError.mockRestore()
  })

  it('keeps the cart counter and favourites as local state', async () => {
    server.use(...catalogHandlers)
    const user = userEvent.setup()
    renderApp('/')
    await screen.findByText('Manzanas Rojas')
    await user.click(screen.getByRole('button', { name: 'Agregar Manzanas Rojas al carrito' }))
    expect(within(document.getElementById('carrito') as HTMLElement).getByText('1', { selector: 'b' })).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Agregar a favoritos' })[0])
    expect(screen.getByText('1 guardados')).toBeInTheDocument()
  })
})

describe('language switch', () => {
  it('changes visible text, <html lang> and the title, and persists the choice', async () => {
    server.use(...catalogHandlers)
    const user = userEvent.setup()
    renderApp('/')
    await screen.findByText('Manzanas Rojas')
    expect(screen.getByText('Compra por categoría')).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('es')
    await waitFor(() => expect(document.title).toBe('Pickaroo | Tu tienda, a tu ritmo'))

    await user.click(screen.getAllByRole('button', { name: 'EN' })[0])

    expect(await screen.findByText('Shop by category')).toBeInTheDocument()
    expect(screen.queryByText('Compra por categoría')).not.toBeInTheDocument()
    expect(document.documentElement.lang).toBe('en')
    await waitFor(() => expect(document.title).toBe('Pickaroo | Your store, at your pace'))
    expect(screen.getByText('3 available')).toBeInTheDocument()
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en')
  })
})

describe('routes', () => {
  it('renders the login form at /login', () => {
    renderApp('/login')
    expect(screen.getByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(screen.getByLabelText('Correo electrónico')).toBeInTheDocument()
    expect(screen.getByLabelText('Contraseña')).toBeInTheDocument()
  })

  it('redirects a signed-out visitor from /app to /login', () => {
    renderApp('/app')
    expect(screen.getByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
  })

  it('renders the dashboard shell at /app for a signed-in user', async () => {
    storeSession()
    server.use(sessionHandler('staff'))
    renderApp('/app')
    expect(await screen.findByText('Panel de Pickaroo')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Hola, Ana Gómez' })).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('Pickaroo | Panel'))
  })

  it('renders the not-found page for unknown routes', () => {
    renderApp('/nope')
    expect(screen.getByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
  })

  it('renders not-found for unknown dashboard paths too', async () => {
    storeSession()
    server.use(sessionHandler('staff'))
    renderApp('/app/unknown')
    expect(await screen.findByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('Pickaroo | Página no encontrada'))
  })
})
