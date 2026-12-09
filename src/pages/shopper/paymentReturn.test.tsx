import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { afterEach, expect, it, vi } from 'vitest'
import { sessionHandler, storeSession } from '../../test/auth'
import { gateway } from '../../test/fixtures'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'
import { paymentReturn, withoutPaymentReturn } from '../../payments/returnState'
import { PAYMENT_CHECK_MS, PAYMENT_CHECKS } from './ShopperOrdersPage'

const PAY_URL = 'https://checkout.stripe.com/c/pay/cs_test_9'
const order = (paymentStatus: string, extra: Record<string, unknown> = {}) => ({
  __typename: 'Order', id: 'o1', number: 'PK-0001', status: 'PENDING', mode: 'PICKUP', createdAt: '2026-12-09T15:00:00.000Z', subtotal: 90, deliveryFee: 0, total: 90,
  paymentMethod: 'CARD', paymentStatus, paymentExpiresAt: '2026-12-09T15:31:00.000Z', checkoutUrl: paymentStatus === 'REQUIRES_PAYMENT' ? PAY_URL : null,
  store: { __typename: 'Store', id: 's1', name: 'Centro' },
  items: [{ __typename: 'OrderItem', name: 'Manzanas', quantity: 1, unit: 'KG', unitPrice: 90, lineTotal: 90 }],
  ...extra,
})

function serve(statuses: string[], seen: { reads: number } = { reads: 0 }) {
  storeSession()
  server.use(sessionHandler('customer'), gateway.query('ShopperOrder', () => {
    const status = statuses[Math.min(seen.reads, statuses.length - 1)]
    seen.reads += 1
    return HttpResponse.json({ data: { order: order(status) } })
  }))
  return seen
}

afterEach(() => vi.useRealTimers())

it('reads the return parameters of Stripe', () => {
  expect(paymentReturn('?pago=completado&session_id=cs_1')).toBe('completed')
  expect(paymentReturn('?pago=cancelado')).toBe('cancelled')
  expect(paymentReturn('?pago=otro')).toBeNull()
  expect(paymentReturn('')).toBeNull()
  expect(withoutPaymentReturn('?pago=completado&session_id=cs_1&status=DELIVERED')).toBe('?status=DELIVERED')
  expect(withoutPaymentReturn('?pago=cancelado')).toBe('')
})

it('shows the payment as being confirmed, then as authorized once the order is read again from the network', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const seen = serve(['REQUIRES_PAYMENT', 'REQUIRES_PAYMENT', 'AUTHORIZED'])
  renderApp('/mis-pedidos/o1?pago=completado&session_id=cs_test_9')

  expect(await screen.findByRole('heading', { name: 'Estamos confirmando tu pago…' })).toBeVisible()
  expect(screen.queryByRole('link', { name: 'Pagar ahora' })).not.toBeInTheDocument()
  await act(() => vi.advanceTimersByTimeAsync(PAYMENT_CHECK_MS))
  await vi.waitFor(() => expect(seen.reads).toBe(2))
  await act(() => vi.advanceTimersByTimeAsync(PAYMENT_CHECK_MS))
  expect(await screen.findByRole('heading', { name: 'Pago autorizado' })).toBeVisible()
  expect(seen.reads).toBe(3)
  expect(screen.getByText(/Pago: Tarjeta · Autorizado/)).toBeVisible()
  // Authorized: it stops asking.
  await act(() => vi.advanceTimersByTimeAsync(PAYMENT_CHECK_MS * 3))
  expect(seen.reads).toBe(3)
})

it('says so when the confirmation takes too long, and checks again on request', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const seen = serve(['REQUIRES_PAYMENT'])
  renderApp('/mis-pedidos/o1?pago=completado')
  await screen.findByRole('heading', { name: 'Estamos confirmando tu pago…' })
  for (let i = 1; i <= PAYMENT_CHECKS; i++) {
    // Each check is scheduled once the previous read came back, so wait for it before moving the clock again.
    await act(() => vi.advanceTimersByTimeAsync(PAYMENT_CHECK_MS))
    await vi.waitFor(() => expect(seen.reads).toBe(i + 1))
  }
  expect(await screen.findByRole('heading', { name: 'Tu pago tarda más de lo normal en confirmarse' })).toBeVisible()
  const reads = seen.reads
  await act(() => vi.advanceTimersByTimeAsync(PAYMENT_CHECK_MS * 3))
  expect(seen.reads).toBe(reads)

  server.use(gateway.query('ShopperOrder', () => HttpResponse.json({ data: { order: order('CAPTURED') } })))
  await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).click(screen.getByRole('button', { name: 'Revisar de nuevo' }))
  await act(() => vi.advanceTimersByTimeAsync(PAYMENT_CHECK_MS))
  expect(await screen.findByRole('heading', { name: 'Pago recibido' })).toBeVisible()
}, 20_000)

it('offers to retry with the payment page after cancelling, while the order can still be paid', async () => {
  serve(['REQUIRES_PAYMENT'])
  renderApp('/mis-pedidos/o1?pago=cancelado')
  expect(await screen.findByRole('heading', { name: 'Pago cancelado' })).toBeVisible()
  expect(screen.getByRole('link', { name: 'Intentar pagar de nuevo' })).toHaveAttribute('href', PAY_URL)
})

it('shows no payment link when the API stopped offering one, and ignores a link that is not https', async () => {
  storeSession()
  server.use(sessionHandler('customer'), gateway.query('ShopperOrder', () => HttpResponse.json({ data: { order: order('REQUIRES_PAYMENT', { checkoutUrl: 'javascript:alert(1)' }) } })))
  renderApp('/mis-pedidos/o1?pago=cancelado')
  expect(await screen.findByRole('heading', { name: 'Pago cancelado' })).toBeVisible()
  expect(screen.queryByRole('link', { name: 'Intentar pagar de nuevo' })).not.toBeInTheDocument()
})

it('shows the payment as expired when the order was abandoned', async () => {
  serve(['ABANDONED'])
  renderApp('/mis-pedidos/o1?pago=cancelado')
  expect(await screen.findByRole('heading', { name: 'Pago vencido' })).toBeVisible()
  expect(screen.queryByRole('link', { name: 'Intentar pagar de nuevo' })).not.toBeInTheDocument()
})

it('waits for payment, with the deadline and a way to pay, when the order is opened without a return parameter', async () => {
  serve(['REQUIRES_PAYMENT'])
  renderApp('/mis-pedidos/o1')
  expect(await screen.findByRole('heading', { name: 'Esperando el pago' })).toBeVisible()
  expect(screen.getByText(/Paga antes de/)).toBeVisible()
  expect(screen.getByRole('link', { name: 'Pagar ahora' })).toHaveAttribute('href', PAY_URL)
})

it('shows no payment notice for a cash order and keeps the return parameters out of the link back to the list', async () => {
  storeSession()
  server.use(sessionHandler('customer'), gateway.query('ShopperOrder', () => HttpResponse.json({ data: { order: order('NOT_REQUIRED', { paymentMethod: 'CASH' }) } })))
  renderApp('/mis-pedidos/o1?pago=completado&session_id=cs_1')
  await screen.findByRole('heading', { name: 'Pedido PK-0001' })
  expect(screen.queryByRole('heading', { name: /pago/i })).not.toBeInTheDocument()
  expect(screen.getByText(/Pago: Efectivo/)).toBeVisible()
  expect(screen.getByRole('link', { name: /Volver a mis pedidos/ })).toHaveAttribute('href', '/mis-pedidos')
})

it('shows how each order is paid in the list', async () => {
  storeSession()
  const row = (id: string, number: string, paymentMethod: string, paymentStatus: string) => ({ id, number, status: 'PENDING', mode: 'PICKUP', createdAt: '2026-12-09T15:00:00.000Z', total: 90, paymentMethod, paymentStatus, store: { id: 's1', name: 'Centro' }, items: [{ quantity: 1 }] })
  server.use(sessionHandler('customer'), gateway.query('ShopperOrders', () => HttpResponse.json({ data: { orders: [row('o1', 'PK-0001', 'CARD', 'REQUIRES_PAYMENT'), row('o2', 'PK-0002', 'CARD', 'CAPTURED')] } })))
  renderApp('/mis-pedidos')
  expect(await screen.findByText('Tarjeta · Pago pendiente')).toBeVisible()
  expect(screen.getByText('Tarjeta · Pagado')).toBeVisible()
})
