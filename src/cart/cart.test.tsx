import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { expect, it } from 'vitest'
import { sessionHandler, storeSession } from '../test/auth'
import { catalogHandlers, gateway, products } from '../test/fixtures'
import { renderApp } from '../test/render'
import { server } from '../test/server'
import { setToken } from '../auth/tokenStorage'

it('restores the server cart, isolates shoppers, and recovers from a failed write', async () => {
  const counts = new Map<string, number>()
  const user = userEvent.setup()
  function cart(request: Request, change?: number) {
    const owner = request.headers.get('authorization')!
    if (change !== undefined) counts.set(owner, change)
    const quantity = counts.get(owner) ?? 0
    return {
      __typename: 'Cart', itemCount: quantity, unavailable: [],
      items: quantity ? [{ __typename: 'CartLine', quantity, available: true, product: products[0], package: null }] : [],
      quote: quantity ? { __typename: 'OrderQuote', total: 90 * quantity } : null,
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
  let view = renderApp('/')
  expect(await screen.findByText('Tu carrito está vacío.')).toBeVisible()
  await user.click(await screen.findByRole('button', { name: 'Agregar Manzanas Rojas al carrito' }))
  await user.click(await screen.findByRole('button', { name: 'Aumentar cantidad de Manzanas Rojas' }))
  expect(await screen.findByRole('link', { name: 'Carrito (2)' })).toBeVisible()
  expect(within(screen.getByRole('region', { name: 'Carrito' })).getByText(/180\.00/)).toBeVisible()
  view.unmount()
  view = renderApp('/')
  expect(await screen.findByRole('link', { name: 'Carrito (2)' })).toBeVisible()
  view.unmount()
  setToken('second-shopper')
  view = renderApp('/')
  expect(await screen.findByText('Tu carrito está vacío.')).toBeVisible()
  view.unmount()
  storeSession()
  renderApp('/')
  server.use(gateway.mutation('RemoveCartLine', () => HttpResponse.error(), { once: true }))
  await user.click(await screen.findByRole('button', { name: 'Quitar Manzanas Rojas' }))
  expect(await screen.findByRole('alert')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Reintentar' }))
  await user.click(await screen.findByRole('button', { name: 'Quitar Manzanas Rojas' }))
  expect(await screen.findByText('Tu carrito está vacío.')).toBeVisible()
})
