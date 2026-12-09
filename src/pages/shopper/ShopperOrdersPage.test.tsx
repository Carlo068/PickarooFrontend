import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { expect, it } from 'vitest'
import { errorResponse, sessionHandler, storeSession } from '../../test/auth'
import { gateway } from '../../test/fixtures'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

const row = { id: 'order-1', number: 'PK-0001', status: 'DELIVERED', mode: 'PICKUP', createdAt: '2026-11-27T15:00:00.000Z', total: 245, store: { id: 's1', name: 'Centro' }, items: [{ quantity: 2 }] }
const detailOrder = (status: string) => ({ ...row, __typename: 'Order', status, subtotal: 245, deliveryFee: 0, items: [{ __typename: 'OrderItem', name: 'Manzanas', quantity: 2, unit: 'PIECE', unitPrice: 122.5, lineTotal: 245 }] })

it('requests only the signed-in customer’s orders and opens the detail with a return context', async () => {
  storeSession()
  server.use(
    sessionHandler('customer'),
    gateway.query('ShopperOrders', ({ variables }) => {
      expect(variables.userId).toBe('u2')
      return HttpResponse.json({ data: { orders: [row] } })
    }),
    gateway.query('ShopperOrder', ({ variables }) => {
      expect(variables.id).toBe('order-1')
      return HttpResponse.json({ data: { order: { ...row, subtotal: 245, deliveryFee: 0, items: [{ name: 'Manzanas', quantity: 2, unit: 'PIECE', unitPrice: 122.5, lineTotal: 245 }] } } })
    }),
  )
  const { router } = renderApp('/mis-pedidos?status=DELIVERED')
  const link = await screen.findByRole('link', { name: /PK-0001/ })
  expect(link).toHaveAttribute('href', '/mis-pedidos/order-1?status=DELIVERED')
  await router.navigate('/mis-pedidos/order-1?status=DELIVERED')
  expect(await screen.findByText('2 × Manzanas')).toBeVisible()
  expect(screen.getByRole('link', { name: /Volver a mis pedidos/ })).toHaveAttribute('href', '/mis-pedidos?status=DELIVERED')
})

it('lets the customer cancel a pending order after confirmation and updates its status', async () => {
  storeSession()
  const user = userEvent.setup()
  server.use(
    sessionHandler('customer'),
    gateway.query('ShopperOrder', () => HttpResponse.json({ data: { order: detailOrder('PENDING') } })),
    gateway.mutation('CancelOrder', ({ variables }) => {
      expect(variables.id).toBe('order-1')
      return HttpResponse.json({ data: { cancelOrder: { __typename: 'Order', id: 'order-1', status: 'CANCELLED', updatedAt: '2026-12-06T12:00:00.000Z' } } })
    }),
  )

  renderApp('/mis-pedidos/order-1')
  await screen.findByRole('heading', { name: 'Pedido PK-0001' })
  await user.click(screen.getByRole('button', { name: 'Cancelar pedido' }))
  const dialog = screen.getByRole('alertdialog', { name: '¿Cancelar el pedido PK-0001?' })
  expect(within(dialog).getByRole('button', { name: 'Conservar pedido' })).toHaveFocus()
  await user.click(within(dialog).getByRole('button', { name: 'Cancelar pedido' }))

  await waitFor(() => expect(screen.queryByRole('button', { name: 'Cancelar pedido' })).not.toBeInTheDocument())
  expect(await screen.findByText('Cancelado')).toBeVisible()
})

it('does not offer customer cancellation after the store accepts the order', async () => {
  storeSession()
  server.use(
    sessionHandler('customer'),
    gateway.query('ShopperOrder', () => HttpResponse.json({ data: { order: detailOrder('CONFIRMED') } })),
  )

  renderApp('/mis-pedidos/order-1')
  await screen.findByRole('heading', { name: 'Pedido PK-0001' })
  expect(screen.queryByRole('button', { name: 'Cancelar pedido' })).not.toBeInTheDocument()
})

it('refreshes an order and shows a translated error when the server rejects a stale cancellation', async () => {
  storeSession()
  const user = userEvent.setup()
  let reads = 0
  server.use(
    sessionHandler('customer'),
    gateway.query('ShopperOrder', () => {
      reads += 1
      return HttpResponse.json({ data: { order: detailOrder(reads === 1 ? 'PENDING' : 'CONFIRMED') } })
    }),
    gateway.mutation('CancelOrder', () => errorResponse('FORBIDDEN', { reason: 'ORDER_CANCEL_DENIED' })),
  )

  renderApp('/mis-pedidos/order-1')
  await screen.findByRole('heading', { name: 'Pedido PK-0001' })
  await user.click(screen.getByRole('button', { name: 'Cancelar pedido' }))
  await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancelar pedido' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('La tienda ya aceptó este pedido y ya no se puede cancelar.')
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Cancelar pedido' })).not.toBeInTheDocument())
})

it('redirects a signed-out visitor to login with their requested account route', async () => {
  server.use(sessionHandler('customer'))
  const { router } = renderApp('/cuenta')
  await screen.findByRole('heading', { name: 'Iniciar sesión' })
  expect(router.state.location.pathname).toBe('/login')
  expect(router.state.location.search).toContain(encodeURIComponent('/cuenta'))
})
