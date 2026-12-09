import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { beforeEach, expect, it, vi } from 'vitest'
import { errorResponse, sessionHandler, storeSession } from '../test/auth'
import { catalogHandlers, gateway, products } from '../test/fixtures'
import { renderApp } from '../test/render'
import { server } from '../test/server'
import { redirectToExternal } from '../payments/redirect'
import { PaymentMethodSelector } from './PaymentMethodSelector'

vi.mock('../payments/redirect', async (original) => ({ ...(await original<typeof import('../payments/redirect')>()), redirectToExternal: vi.fn() }))

beforeEach(() => vi.mocked(redirectToExternal).mockClear())

it('offers cash and card, and shows card disabled with the reason when the store cannot take it', async () => {
  const user = userEvent.setup()
  const onChange = vi.fn()
  const view = render(<PaymentMethodSelector value="CASH" onChange={onChange} acceptsCard={false} />)
  expect(screen.getByRole('group', { name: 'Método de pago' })).toBeVisible()
  expect(screen.getByRole('radio', { name: /Efectivo/ })).toBeChecked()
  const card = screen.getByRole('radio', { name: /Tarjeta/ })
  expect(card).toBeDisabled()
  expect(card).toHaveAccessibleDescription('Esta sucursal aún no acepta pagos con tarjeta.')
  await user.click(card)
  expect(onChange).not.toHaveBeenCalled()

  view.rerender(<PaymentMethodSelector value="CASH" onChange={onChange} acceptsCard />)
  expect(screen.getByRole('radio', { name: /Tarjeta/ })).toBeEnabled()
  await user.click(screen.getByRole('radio', { name: /Tarjeta/ }))
  expect(onChange).toHaveBeenCalledWith('CARD')
})

function cartFor(acceptsCardPayments: boolean) {
  const total = products[0].effectivePrice
  return {
    __typename: 'Cart', itemCount: 1, store: { ...products[0].store, deliveryFee: 0, freeDeliveryThreshold: null, acceptsCardPayments }, quoteError: null, unavailable: [],
    items: [{ __typename: 'CartLine', quantity: 1, available: true, product: products[0], package: null }],
    quote: { __typename: 'OrderQuote', quoteId: 'quote-1', mode: 'PICKUP', subtotal: total, deliveryFee: 0, total },
  }
}

async function openCart(acceptsCardPayments: boolean) {
  storeSession()
  server.use(...catalogHandlers, sessionHandler('customer'),
    gateway.query('ShopperCart', () => HttpResponse.json({ data: { cart: cartFor(acceptsCardPayments) } })),
    gateway.query('ReviewShopperCart', () => HttpResponse.json({ data: { cart: cartFor(acceptsCardPayments) } })),
  )
  renderApp('/carrito')
  const region = await screen.findByRole('region', { name: 'Carrito' })
  await userEvent.setup().click(await within(region).findByRole('button', { name: 'Revalidar precio y disponibilidad' }))
  await within(region).findByText(/Cotización actualizada/)
  return region
}

it('places a card order with the hosted checkout flow and sends the browser to its checkoutUrl', async () => {
  const user = userEvent.setup()
  const inputs: Record<string, unknown>[] = []
  const region = await openCart(true)
  server.use(gateway.mutation('SubmitShopperCheckout', ({ variables }) => {
    inputs.push(variables.input as Record<string, unknown>)
    return HttpResponse.json({ data: { checkoutCart: {
      __typename: 'Order', id: 'order-9', number: 'PK-9', mode: 'PICKUP', status: 'PENDING', total: 90, deliveryFee: 0,
      paymentMethod: 'CARD', paymentStatus: 'REQUIRES_PAYMENT', checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_test_1',
    } } })
  }))

  await user.click(within(region).getByRole('radio', { name: /Tarjeta/ }))
  await user.click(within(region).getByRole('button', { name: 'Pagar con tarjeta' }))

  expect(await within(region).findByText('Te llevamos a la página de pago seguro…')).toBeVisible()
  expect(redirectToExternal).toHaveBeenCalledExactlyOnceWith('https://checkout.stripe.com/c/pay/cs_test_1')
  expect(inputs[0]).toMatchObject({ paymentMethod: 'CARD', cardFlow: 'HOSTED_CHECKOUT', quoteId: 'quote-1', mode: 'PICKUP' })
  expect(inputs[0].idempotencyKey).toEqual(expect.any(String))
  // Not confirmed yet: the order waits for its payment.
  expect(within(region).queryByText(/confirmado/)).not.toBeInTheDocument()
})

it('keeps cash as the default method, and card disabled when the store does not accept it', async () => {
  const user = userEvent.setup()
  const inputs: Record<string, unknown>[] = []
  const region = await openCart(false)
  server.use(gateway.mutation('SubmitShopperCheckout', ({ variables }) => {
    inputs.push(variables.input as Record<string, unknown>)
    return HttpResponse.json({ data: { checkoutCart: { __typename: 'Order', id: 'o1', number: 'PK-1', mode: 'PICKUP', status: 'PENDING', total: 90, deliveryFee: 0, paymentMethod: 'CASH', paymentStatus: 'NOT_REQUIRED', checkoutUrl: null } } })
  }))
  expect(within(region).getByRole('radio', { name: /Tarjeta/ })).toBeDisabled()
  expect(within(region).getByRole('radio', { name: /Efectivo/ })).toBeChecked()

  await user.click(within(region).getByRole('button', { name: 'Confirmar pedido' }))
  expect(await within(region).findByText(/Pedido PK-1 confirmado/)).toBeVisible()
  expect(inputs[0]).toMatchObject({ paymentMethod: 'CASH' })
  expect(inputs[0]).not.toHaveProperty('cardFlow')
  expect(redirectToExternal).not.toHaveBeenCalled()
})

it('shows translated text for card errors, never the API message, and starts a new purchase (new key) after each of them', async () => {
  const user = userEvent.setup()
  const keys: string[] = []
  const region = await openCart(true)
  const replies = [
    () => errorResponse('SERVICE_UNAVAILABLE', { service: 'PAYMENTS' }),
    () => errorResponse('CARD_PAYMENTS_UNAVAILABLE', { storeId: 's1', reason: 'BELOW_MINIMUM', minimumAmount: 10 }),
  ]
  server.use(gateway.mutation('SubmitShopperCheckout', ({ variables }) => {
    keys.push(variables.input.idempotencyKey as string)
    return replies.shift()!()
  }))
  await user.click(within(region).getByRole('radio', { name: /Tarjeta/ }))
  await user.click(within(region).getByRole('button', { name: 'Pagar con tarjeta' }))
  expect(await within(region).findByText(/Los pagos con tarjeta no están disponibles por ahora/)).toBeVisible()
  expect(screen.queryByText(/Mensaje interno del API/)).not.toBeInTheDocument()

  // The order was cancelled and the cart kept its items: a repeat with the same key would answer ORDER_NOT_AWAITING_PAYMENT.
  await user.click(within(region).getByRole('button', { name: 'Pagar con tarjeta' }))
  expect(await within(region).findByText(/al menos 10 MXN/)).toBeVisible()
  expect(keys[1]).not.toBe(keys[0])

  // CARD_PAYMENTS_UNAVAILABLE rejected before anything was reserved: the next try is a new purchase.
  server.use(gateway.mutation('SubmitShopperCheckout', ({ variables }) => {
    keys.push(variables.input.idempotencyKey as string)
    return errorResponse('CARD_PAYMENTS_UNAVAILABLE', { reason: 'ACCOUNT_NOT_READY' })
  }))
  await user.click(within(region).getByRole('button', { name: 'Pagar con tarjeta' }))
  expect(await within(region).findByText(/aún no está lista para cobrar con tarjeta/)).toBeVisible()
  expect(keys[2]).not.toBe(keys[1])
  server.use(gateway.mutation('SubmitShopperCheckout', ({ variables }) => {
    keys.push(variables.input.idempotencyKey as string)
    return errorResponse('ORDER_NOT_AWAITING_PAYMENT', { orderId: 'o1', paymentStatus: 'ABANDONED' })
  }))
  await user.click(within(region).getByRole('button', { name: 'Pagar con tarjeta' }))
  expect(await within(region).findByText(/ya no espera un pago/)).toBeVisible()
  expect(keys[3]).not.toBe(keys[2])
  expect(redirectToExternal).not.toHaveBeenCalled()
})

it('ends the redirect state when the shopper comes back from Stripe, and gives a changed cart a new idempotency key', async () => {
  const user = userEvent.setup()
  const keys: string[] = []
  const region = await openCart(true)
  server.use(
    gateway.mutation('SubmitShopperCheckout', ({ variables }) => {
      keys.push(variables.input.idempotencyKey as string)
      return HttpResponse.json({ data: { checkoutCart: {
        __typename: 'Order', id: 'order-9', number: 'PK-9', mode: 'PICKUP', status: 'PENDING', total: 90, deliveryFee: 0,
        paymentMethod: 'CARD', paymentStatus: 'REQUIRES_PAYMENT', checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_test_1',
      } } })
    }),
    gateway.mutation('ChangeCartQuantity', () => HttpResponse.json({ data: { setCartItemQuantity: cartFor(true) } })),
  )
  await user.click(within(region).getByRole('radio', { name: /Tarjeta/ }))
  await user.click(within(region).getByRole('button', { name: 'Pagar con tarjeta' }))
  expect(await within(region).findByText('Te llevamos a la página de pago seguro…')).toBeVisible()
  expect(within(region).getByRole('button', { name: 'Pagar con tarjeta' })).toBeDisabled()

  // Back from Stripe out of the back/forward cache: the page is the same, so the redirect state must not stay.
  const pageshow = new Event('pageshow')
  Object.defineProperty(pageshow, 'persisted', { value: true })
  act(() => { window.dispatchEvent(pageshow) })
  await waitFor(() => expect(within(region).getByRole('button', { name: 'Pagar con tarjeta' })).toBeEnabled())
  expect(within(region).queryByText('Te llevamos a la página de pago seguro…')).not.toBeInTheDocument()

  // The same cart again replays the same order (no second order) ...
  await user.click(within(region).getByRole('button', { name: 'Pagar con tarjeta' }))
  await waitFor(() => expect(keys).toHaveLength(2))
  expect(keys[1]).toBe(keys[0])

  // ... but once the cart changes, the old order (old items, old total) must not be replayed.
  act(() => { window.dispatchEvent(pageshow) })
  await waitFor(() => expect(within(region).getByRole('button', { name: 'Aumentar cantidad de Manzanas Rojas' })).toBeEnabled())
  await user.click(within(region).getByRole('button', { name: 'Aumentar cantidad de Manzanas Rojas' }))
  await user.click(await within(region).findByRole('button', { name: 'Revalidar precio y disponibilidad' }))
  await user.click(await within(region).findByRole('button', { name: 'Pagar con tarjeta' }))
  await waitFor(() => expect(keys).toHaveLength(3))
  expect(keys[2]).not.toBe(keys[1])
})
