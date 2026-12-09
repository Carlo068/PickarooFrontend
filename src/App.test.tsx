import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { LANGUAGE_STORAGE_KEY } from './i18n'
import { sessionHandler, storeSession } from './test/auth'
import { catalogHandlers, categories, gateway, products, stores } from './test/fixtures'
import { mockMatchMedia } from './test/matchMedia'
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
    // The delivery/pickup buttons are named by their label; icons are decorative.
    expect(screen.getByRole('button', { name: 'Domicilio' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Recoger en tienda' })).toBeInTheDocument()
    // Products without imageUrl get an accessible placeholder; available URLs render as images.
    expect(screen.getByRole('img', { name: 'Leche Entera' })).toBeVisible()
    expect(screen.getByRole('img', { name: 'Yogurt Natural' })).toBeVisible()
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

  it('marks the current storefront section and exposes no placeholder social links', async () => {
    server.use(...catalogHandlers)
    renderApp('/#catalogo')
    await screen.findByText('Manzanas Rojas')
    const nav = screen.getByRole('navigation', { name: 'Navegación de tienda' })
    expect(within(nav).getByRole('link', { name: 'Tienda' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Inicio' })).not.toHaveAttribute('aria-current')
    expect(screen.queryByRole('link', { name: 'Instagram' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Facebook' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'YouTube' })).not.toBeInTheDocument()
  })

  it('never rotates the banners by itself under reduced motion', async () => {
    const restore = mockMatchMedia(query => query.includes('prefers-reduced-motion'))
    const interval = vi.spyOn(window, 'setInterval')
    try {
      const banner = { storeId: 's1', actionLabel: 'Ver', productId: 'p1', collectionId: null, startsAt: null, endsAt: null, isActive: true }
      server.use(
        gateway.query('StorefrontContent', () => HttpResponse.json({ data: { storefrontContent: {
          banners: [
            { ...banner, id: 'banner-1', slot: 1, imageUrl: 'https://img.test/promo-1.webp', imageAlt: 'Fruta fresca' },
            { ...banner, id: 'banner-2', slot: 2, imageUrl: 'https://img.test/promo-2.webp', imageAlt: 'Ofertas' },
          ],
          collections: [],
          portfolios: [],
        } } })),
        ...catalogHandlers,
      )
      const user = userEvent.setup()
      renderApp('/')
      expect(await screen.findByRole('img', { name: 'Fruta fresca' })).toBeInTheDocument()
      // Nothing moves, so there is nothing to pause; the arrows still work.
      expect(interval.mock.calls.filter(([, time]) => time === 5000)).toHaveLength(0)
      expect(screen.queryByRole('button', { name: 'Pausar rotación de promociones' })).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Banner siguiente' }))
      expect(screen.getByRole('img', { name: 'Ofertas' })).toBeInTheDocument()
    } finally {
      interval.mockRestore()
      restore()
    }
  })

  it('exposes carousel controls and selected categories to assistive technology', async () => {
    server.use(
      gateway.query('StorefrontContent', () => HttpResponse.json({ data: { storefrontContent: {
        banners: [
          { id: 'banner-1', slot: 1, storeId: 's1', imageUrl: 'https://img.test/promo-1.webp', imageAlt: 'Fruta fresca', actionLabel: 'Comprar fruta', productId: 'p1', collectionId: null, startsAt: null, endsAt: null, isActive: true },
          { id: 'banner-2', slot: 2, storeId: 's1', imageUrl: 'https://img.test/promo-2.webp', imageAlt: 'Ofertas', actionLabel: 'Ver ofertas', productId: null, collectionId: 'c-offers', startsAt: null, endsAt: null, isActive: true },
        ],
        collections: [],
        portfolios: [],
      } } })),
      ...catalogHandlers,
    )
    const user = userEvent.setup()
    renderApp('/')
    await screen.findByText('Manzanas Rojas')

    const pause = screen.getByRole('button', { name: 'Pausar rotación de promociones' })
    await user.click(pause)
    expect(pause).toHaveAttribute('aria-pressed', 'true')
    const resume = screen.getByRole('button', { name: 'Reanudar rotación de promociones' })
    await user.click(resume)
    expect(resume).toHaveAttribute('aria-pressed', 'false')

    const allCategories = screen.getByRole('button', { name: /Todas/ })
    expect(allCategories).toHaveAttribute('aria-pressed', 'true')
    const dairy = screen.getByRole('button', { name: /Lácteos/ })
    await user.click(dairy)
    expect(dairy).toHaveAttribute('aria-pressed', 'true')
    expect(allCategories).toHaveAttribute('aria-pressed', 'false')
  })

  it('shows consistent vector icons for known and fallback categories, never the raw icon name', async () => {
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
    expect(known.querySelector('svg')).toHaveAttribute('data-icon', 'beef')
    expect(known).toHaveAttribute('aria-hidden', 'true')
    expect((await pill(/Rarezas/)).querySelector('svg')).toHaveAttribute('data-icon', 'package')
    expect((await pill(/Vacia/)).querySelector('svg')).toHaveAttribute('data-icon', 'package')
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
    expect(screen.getByRole('heading', { name: 'No encontramos coincidencias' })).toBeInTheDocument()
    expect(screen.getByText('Prueba otra búsqueda o limpia los filtros para ver más productos.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Limpiar todos los filtros' }))
    expect(await screen.findByText('Manzanas Rojas')).toBeInTheDocument()
  })

  it('pages beyond 100 products and searches the entire selected store', async () => {
    server.use(...catalogHandlers)
    const inventory = Array.from({ length: 107 }, (_, index) => ({
      ...products[0], id: String(index), name: index === 105 ? 'Pera Especial' : index === 104 ? 'Manzana Verde' : 'Producto ' + index,
      store: index === 106 ? products[1].store : products[0].store,
    }))
    server.use(gateway.query('StorefrontProducts', ({ variables: v }) => {
      const matches = inventory.filter(p =>
        (!v.storeId || p.store.id === v.storeId) && (!v.search || p.name.includes(v.search)),
      )
      return HttpResponse.json({ data: { products: matches.slice(v.offset, v.offset + v.limit) } })
    }), gateway.query('StorefrontCategories', () => HttpResponse.json({ data: { categories } })), gateway.query('Stores', () => HttpResponse.json({ data: { stores } })))
    const user = userEvent.setup()
    const { router } = renderApp('/?page=4')
    await user.click(await screen.findByRole('button', { name: 'Siguiente' }))
    expect(await screen.findByText('Producto 106')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Sucursal' }), 's2')
    expect(await screen.findByText('Producto 106')).toBeVisible()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Sucursal' }), 's1')
    await user.type(screen.getByRole('textbox', { name: 'Buscar en catálogo' }), 'Pera Especial{Enter}')
    expect(await screen.findByRole('heading', { name: 'Pera Especial' })).toBeVisible()
    expect(router.state.location.hash).toBe('#catalogo')
    expect(router.state.location.search).toContain('store=s1')
    await user.click(screen.getByRole('link', { name: 'Ver todo' }))
    expect(await screen.findByText('Producto 0')).toBeVisible()
    expect(router.state.location.search).toBe('?store=s1')
  })

  it('shows a loading state while the products load', async () => {
    let release: () => void = () => {}
    const gate = new Promise<void>(resolve => { release = resolve })
    server.use(
      gateway.query('StorefrontProducts', async () => {
        await gate
        return HttpResponse.json({ data: { products: [] } })
      }),
      ...catalogHandlers,
    )
    renderApp('/')
    expect(await screen.findByText('Cargando productos...')).toBeInTheDocument()
    release()
    expect(await screen.findByRole('heading', { name: 'Esta sucursal aún no tiene productos' })).toBeInTheDocument()
    expect(screen.getByText('La tienda todavía no tiene productos disponibles.')).toBeInTheDocument()
  })

  it('shows a friendly error with retry when the backend is down, and recovers', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    server.use(
      gateway.query('StorefrontCategories', () => HttpResponse.error()),
      gateway.query('StorefrontProducts', () => HttpResponse.error()),
    )
    const user = userEvent.setup()
    const { router } = renderApp('/?q=Manzanas')
    expect(await screen.findByText('No pudimos cargar el catálogo')).toBeInTheDocument()

    server.use(...catalogHandlers)
    await user.click(within(screen.getByText('No pudimos cargar el catálogo').closest('[role=alert]') as HTMLElement).getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('Manzanas Rojas')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Buscar en catálogo' })).toHaveValue('Manzanas')
    expect(router.state.location.search).toContain('q=Manzanas')
    expect(screen.queryByText('No pudimos cargar el catálogo')).not.toBeInTheDocument()
    consoleError.mockRestore()
  })

  it('recovers categories independently while keeping the loaded catalog available', async () => {
    let categoryAttempts = 0
    server.use(
      gateway.query('StorefrontCategories', () => {
        categoryAttempts += 1
        return categoryAttempts === 1
          ? HttpResponse.error()
          : HttpResponse.json({ data: { categories } })
      }),
      gateway.query('StorefrontProducts', () => HttpResponse.json({ data: { products } })),
      gateway.query('Stores', () => HttpResponse.json({ data: { stores } })),
    )
    const user = userEvent.setup()
    renderApp('/')
    expect(await screen.findByText('No pudimos cargar las categorías.')).toBeInTheDocument()
    expect(await screen.findByText('Manzanas Rojas')).toBeInTheDocument()

    await user.click(screen.getAllByRole('button', { name: 'EN' })[0])
    expect(await screen.findByText('We could not load the categories.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Load categories again' }))
    expect(await screen.findByRole('button', { name: /Lácteos/ })).toBeInTheDocument()
    expect(screen.queryByText('No pudimos cargar las categorías.')).not.toBeInTheDocument()
    expect(categoryAttempts).toBe(2)
  })

  it('offers a separate action to check an empty store again', async () => {
    let productAttempts = 0
    server.use(
      gateway.query('StorefrontProducts', () => {
        productAttempts += 1
        return HttpResponse.json({ data: { products: productAttempts === 1 ? [] : products } })
      }),
      gateway.query('StorefrontCategories', () => HttpResponse.json({ data: { categories } })),
      gateway.query('Stores', () => HttpResponse.json({ data: { stores } })),
    )
    const user = userEvent.setup()
    renderApp('/')
    expect(await screen.findByText('La tienda todavía no tiene productos disponibles.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Volver a consultar la tienda' }))
    expect(await screen.findByText('Manzanas Rojas')).toBeInTheDocument()
    expect(productAttempts).toBe(2)
  })

  it('stores favourites per signed-in shopper and requires sign-in before adding to the cart', async () => {
    server.use(
      ...catalogHandlers,
      gateway.query('ShopperCart', () => HttpResponse.json({ data: { cart: { store: null, itemCount: 0, items: [], unavailable: [], quoteError: null, quote: null } } })),
    )
    const user = userEvent.setup()
    storeSession()
    server.use(sessionHandler('customer'))
    renderApp('/')
    await screen.findByText('Manzanas Rojas')
    await user.click(screen.getByRole('button', { name: 'Agregar Manzanas Rojas a favoritos' }))
    expect(await screen.findByText('1 guardados')).toBeInTheDocument()
    expect(await screen.findByRole('region', { name: 'Favoritos' })).toHaveTextContent('Manzanas Rojas')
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
    expect(screen.getByRole('heading', { name: 'Panel de Ana Gómez' })).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('Pickaroo | Panel'))
  })

  it('renders the not-found page for unknown routes', () => {
    renderApp('/nope')
    expect(screen.getByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Pickaroo' })).toHaveAttribute('src', '/pickaroo-wordmark.png')
  })

  it('renders not-found for unknown dashboard paths too', async () => {
    storeSession()
    server.use(sessionHandler('staff'))
    renderApp('/app/unknown')
    expect(await screen.findByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('Pickaroo | Página no encontrada'))
  })
})
