import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { expect, it } from 'vitest'
import { sessionHandler, storeSession } from '../test/auth'
import { catalogHandlers, gateway, products } from '../test/fixtures'
import { renderApp } from '../test/render'
import { server } from '../test/server'
import { setToken } from '../auth/tokenStorage'

it('shows a localized empty-cart state and keeps the selected store when returning to the catalog', async () => {
  storeSession()
  server.use(...catalogHandlers, sessionHandler('customer'),
    gateway.query('ShopperCart', () => HttpResponse.json({ data: { cart: {
      __typename: 'Cart', itemCount: 0, store: null, quoteError: null,
      items: [], unavailable: [], quote: null,
    } } })),
  )

  renderApp('/carrito?store=s1')

  const cartRegion = await screen.findByRole('region', { name: 'Carrito' })
  expect(await within(cartRegion).findByRole('heading', { name: 'Tu carrito está vacío.' })).toBeVisible()
  expect(within(cartRegion).getByText('Agrega productos para empezar tu pedido.')).toBeVisible()
  expect(within(cartRegion).getByRole('link', { name: 'Ver productos' })).toHaveAttribute('href', '/?store=s1#catalogo')
})

it('restores the server cart, isolates shoppers, and recovers from a failed write', async () => {
  const counts = new Map<string, number>()
  const user = userEvent.setup()
  function cart(request: Request, change?: number) {
    const owner = request.headers.get('authorization')!
    if (change !== undefined) counts.set(owner, change)
    const quantity = counts.get(owner) ?? 0
    return {
      __typename: 'Cart', itemCount: quantity, store: quantity ? products[0].store : null, quoteError: null, unavailable: [],
      items: quantity ? [{ __typename: 'CartLine', quantity, available: true, product: products[0], package: null }] : [],
      quote: quantity ? { __typename: 'OrderQuote', quoteId: 'quote-one', mode: 'PICKUP', subtotal: 90 * quantity, deliveryFee: 0, total: 90 * quantity } : null,
    }
  }
  server.use(...catalogHandlers, sessionHandler('customer'),
    gateway.query('ShopperCart', ({ request }) => HttpResponse.json({ data: { cart: cart(request) } })),
    gateway.mutation('AddCartProduct', ({ request }) => HttpResponse.json({ data: { addToCart: cart(request, 1) } })),
    gateway.mutation('ChangeCartQuantity', ({ request, variables }) =>
      HttpResponse.json({ data: { setCartItemQuantity: cart(request, variables.quantity) } })),
    gateway.mutation('RemoveCartLine', ({ request }) => HttpResponse.json({ data: { removeFromCart: cart(request, 0) } })),
  )
  storeSession()
  let view = renderApp('/carrito')
  expect(await screen.findByText('Tu carrito está vacío.')).toBeVisible()
  await user.click(screen.getByRole('link', { name: 'Ver productos' }))
  await user.click(await screen.findByRole('button', { name: 'Agregar Manzanas Rojas al carrito' }))
  // The cart is on its own page: the storefront confirms the product and offers the way there.
  expect(await screen.findByText('Producto agregado a tu carrito.')).toBeVisible()
  await user.click(screen.getByRole('link', { name: 'Ver carrito' }))
  await user.click(await screen.findByRole('button', { name: 'Aumentar cantidad de Manzanas Rojas' }))
  expect(await screen.findByRole('link', { name: 'Carrito (2)' })).toBeVisible()
  const cartRegion = screen.getByRole('region', { name: 'Carrito' })
  expect(within(cartRegion).getByText('Total vigente').parentElement).toHaveTextContent(/Total vigente.*180\.00/)
  expect(within(cartRegion).getByRole('img', { name: 'Manzanas Rojas' })).toBeVisible()
  view.unmount()
  view = renderApp('/')
  expect(await screen.findByRole('link', { name: 'Carrito (2)' })).toHaveAttribute('href', '/carrito')
  view.unmount()
  setToken('second-shopper')
  view = renderApp('/carrito')
  expect(await screen.findByText('Tu carrito está vacío.')).toBeVisible()
  view.unmount()
  storeSession()
  renderApp('/carrito')
  server.use(gateway.mutation('RemoveCartLine', () => HttpResponse.error(), { once: true }))
  await user.click(await screen.findByRole('button', { name: 'Quitar Manzanas Rojas' }))
  expect((await screen.findAllByRole('alert')).length).toBeGreaterThan(0)
  await user.click(within(screen.getByRole('region', { name: 'Carrito' })).getByRole('button', { name: 'Reintentar' }))
  await user.click(await screen.findByRole('button', { name: 'Quitar Manzanas Rojas' }))
  expect(await screen.findByText('Tu carrito está vacío.')).toBeVisible()
})

it('reconciles stock and price, preserves items after errors, and confirms a store switch', async () => {
  storeSession()
  const user = userEvent.setup()
  let quantity = 4
  let total = 90
  let clears = 0
  let checkoutKey = ''
  function cart() {
    return {
      __typename: 'Cart', itemCount: quantity, store: quantity ? products[0].store : null, quoteError: null,
      items: quantity ? [{ __typename: 'CartLine', quantity, available: quantity <= 2, product: products[0], package: null }] : [],
      unavailable: quantity > 2 ? [{ __typename: 'UnavailableCartLine', productId: 'p1', packageId: null,
        quantity, name: products[0].name, availableQuantity: 2, reason: 'INSUFFICIENT_STOCK' }] : [],
      quote: quantity > 0 && quantity <= 2 ? { __typename: 'OrderQuote', quoteId: 'valid', mode: 'PICKUP', subtotal: total, deliveryFee: 0, total } : null,
    }
  }
  server.use(...catalogHandlers, sessionHandler('customer'),
    gateway.query('ShopperCart', () => HttpResponse.json({ data: { cart: cart() } })),
    gateway.query('ReviewShopperCart', () => HttpResponse.json({ data: { cart: cart() } })),
    gateway.mutation('SubmitShopperCheckout', ({ variables }) => {
      checkoutKey = variables.input.idempotencyKey
      return HttpResponse.json({ data: { checkoutCart: { id: 'order-1', number: 'PK-1001', mode: 'PICKUP', status: 'PENDING', total, deliveryFee: 0 } } })
    }),
    gateway.mutation('ChangeCartQuantity', ({ variables }) => {
      quantity = variables.quantity
      return HttpResponse.json({ data: { setCartItemQuantity: cart() } })
    }),
    gateway.mutation('StartNewStoreCart', () => {
      clears += 1
      quantity = 0
      return HttpResponse.json({ data: { clearCart: true } })
    }),
  )
  const { router } = renderApp('/carrito')
  await user.click(await screen.findByRole('button', { name: 'Ajustar a 2' }))
  expect(await screen.findByRole('link', { name: 'Carrito (2)' })).toBeVisible()
  total = 88
  const review = screen.getByRole('button', { name: 'Revalidar precio y disponibilidad' })
  server.use(gateway.query('ShopperCart', () => HttpResponse.error(), { once: true }))
  await user.click(review)
  expect((await screen.findAllByRole('alert')).length).toBeGreaterThan(0)
  expect(screen.getByRole('link', { name: 'Carrito (2)' })).toBeVisible()
  await user.click(review)
  expect(await screen.findByText(/Cotización actualizada/)).toBeVisible()
  expect(screen.getByText('Total vigente').parentElement).toHaveTextContent(/Total vigente.*88\.00/)
  await user.click(screen.getByRole('button', { name: 'Confirmar pedido' }))
  expect(await screen.findByText(/Pedido PK-1001 confirmado por.*88\.00/)).toBeVisible()
  expect(checkoutKey).toBeTruthy()
  // The cart keeps its items here (this mock never empties it), so a product of another store asks first.
  await user.click(within(screen.getByRole('navigation', { name: 'Navegación de tienda' })).getByRole('link', { name: 'Tienda' }))
  const addMilk = () => screen.findByRole('button', { name: 'Agregar Leche Entera al carrito' })
  await user.click(await addMilk())
  await user.click(await screen.findByRole('button', { name: 'Volver a mi sucursal' }))
  expect(clears).toBe(0)
  expect(router.state.location.search).toContain('store=s1')
  await user.selectOptions(screen.getByRole('combobox', { name: 'Sucursal' }), 's2')
  await user.click(await addMilk())
  await user.click(await screen.findByRole('button', { name: 'Vaciar carrito de Centro' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(clears).toBe(1)
  expect(router.state.location.search).toContain('store=s2')
  await user.click(screen.getByRole('link', { name: 'Carrito (0)' }))
  expect(await screen.findByText('Tu carrito está vacío.')).toBeVisible()
})

it('completes the catalog to cart to order flow with a current quote', async () => {
  storeSession()
  const user = userEvent.setup()
  let quantity = 0
  let checkoutKey = ''
  const total = products[0].effectivePrice
  function cart() {
    return {
      __typename: 'Cart', itemCount: quantity, store: quantity ? products[0].store : null,
      quoteError: null, unavailable: [],
      items: quantity ? [{ __typename: 'CartLine', quantity, available: true, product: products[0], package: null }] : [],
      quote: quantity ? { __typename: 'OrderQuote', quoteId: 'catalog-quote', mode: 'PICKUP', subtotal: total, deliveryFee: 0, total } : null,
    }
  }
  server.use(
    ...catalogHandlers,
    sessionHandler('customer'),
    gateway.query('ShopperCart', () => HttpResponse.json({ data: { cart: cart() } })),
    gateway.query('ReviewShopperCart', () => HttpResponse.json({ data: { cart: cart() } })),
    gateway.mutation('AddCartProduct', () => {
      quantity = 1
      return HttpResponse.json({ data: { addToCart: cart() } })
    }),
    gateway.mutation('SubmitShopperCheckout', ({ variables }) => {
      checkoutKey = variables.input.idempotencyKey
      return HttpResponse.json({ data: { checkoutCart: {
        id: 'catalog-order-1', number: 'PK-2001', mode: 'PICKUP', status: 'PENDING', total, deliveryFee: 0,
      } } })
    }),
  )

  renderApp('/')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Agregar Manzanas Rojas al carrito' })).toBeEnabled())
  await user.click(screen.getByRole('button', { name: 'Agregar Manzanas Rojas al carrito' }))
  await user.click(await screen.findByRole('link', { name: 'Carrito (1)' }))
  const cartRegion = await screen.findByRole('region', { name: 'Carrito' })
  expect(await within(cartRegion).findByRole('heading', { name: 'Tus productos' })).toBeVisible()
  expect(within(cartRegion).getByText('Manzanas Rojas')).toBeVisible()
  expect(within(cartRegion).getByText('Total vigente').parentElement).toHaveTextContent(/Total vigente.*90\.00/)

  await user.click(within(cartRegion).getByRole('button', { name: 'Revalidar precio y disponibilidad' }))
  expect(await within(cartRegion).findByText(/Cotización actualizada/)).toBeVisible()
  await user.click(within(cartRegion).getByRole('button', { name: 'Confirmar pedido' }))
  expect(await within(cartRegion).findByText(/Pedido PK-2001 confirmado por.*90\.00/)).toBeVisible()
  expect(checkoutKey).toBeTruthy()
})
