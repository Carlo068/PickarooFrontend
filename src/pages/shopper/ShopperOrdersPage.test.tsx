import { screen } from '@testing-library/react'
import { HttpResponse } from 'msw'
import { expect, it } from 'vitest'
import { sessionHandler, storeSession } from '../../test/auth'
import { gateway } from '../../test/fixtures'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

const row = { id: 'order-1', number: 'PK-0001', status: 'DELIVERED', mode: 'PICKUP', createdAt: '2026-11-27T15:00:00.000Z', total: 245, store: { id: 's1', name: 'Centro' }, items: [{ quantity: 2 }] }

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

it('redirects a signed-out visitor to login with their requested account route', async () => {
  server.use(sessionHandler('customer'))
  const { router } = renderApp('/cuenta')
  await screen.findByRole('heading', { name: 'Iniciar sesión' })
  expect(router.state.location.pathname).toBe('/login')
  expect(router.state.location.search).toContain(encodeURIComponent('/cuenta'))
})
