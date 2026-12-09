import { screen, within } from '@testing-library/react'
import { HttpResponse } from 'msw'
import { beforeEach, expect, it } from 'vitest'
import { allStores, sessionHandler, storeSession } from '../../../test/auth'
import { gateway } from '../../../test/fixtures'
import { makeOrder, ordersGateway } from '../../../test/orders'
import { renderApp } from '../../../test/render'
import { server } from '../../../test/server'

beforeEach(() => storeSession())

async function open(route: string, ...orders: ReturnType<typeof makeOrder>[]) {
  const api = ordersGateway(orders)
  server.use(sessionHandler('staff'), gateway.query('Stores', () => HttpResponse.json({ data: { stores: allStores } })), ...api.handlers)
  renderApp(route)
  await screen.findByRole('navigation', { name: 'Menú del panel' })
}

it('shows how each order is paid in the branch list: cash, and card with its payment state', async () => {
  await open('/app/sucursal/pedidos',
    makeOrder(1),
    makeOrder(2, { paymentMethod: 'CARD', paymentStatus: 'AUTHORIZED' }),
    makeOrder(3, { paymentMethod: 'CARD', paymentStatus: 'CAPTURED' }),
  )
  const table = await screen.findByRole('table')
  expect(within(table).getByRole('columnheader', { name: 'Pago' })).toBeVisible()
  expect(within(within(table).getByRole('row', { name: /PK-0001/ })).getByText('Efectivo')).toBeVisible()
  expect(within(within(table).getByRole('row', { name: /PK-0002/ })).getByText('Tarjeta · Autorizado')).toBeVisible()
  expect(within(within(table).getByRole('row', { name: /PK-0003/ })).getByText('Tarjeta · Pagado')).toBeVisible()
})

it('shows the payment method and state in the branch order detail', async () => {
  await open('/app/sucursal/pedidos/o2', makeOrder(2, { paymentMethod: 'CARD', paymentStatus: 'AUTHORIZED' }))
  const detail = await screen.findByRole('complementary', { name: 'Detalle del pedido' })
  expect(await within(detail).findByText('Tarjeta · Autorizado')).toBeVisible()
  expect(within(detail).getByText('Pago')).toBeVisible()
})
