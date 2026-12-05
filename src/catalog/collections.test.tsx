import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { expect, it } from 'vitest'
import { gateway, products, stores } from '../test/fixtures'
import { renderApp } from '../test/render'
import { server } from '../test/server'

const collection = { id: 'c-offers', name: 'Ofertas', slug: 'ofertas', description: 'Precios especiales', storeId: 's1', rule: 'ACTIVE_OFFERS', categoryId: null, productIds: [], imageUrl: 'https://img.test/offers.jpg', imageAlt: 'Productos en oferta', sortOrder: 1, startsAt: null, endsAt: null, isActive: true }
const content = {
  banners: [{ id: 'b1', slot: 1, storeId: 's1', imageUrl: 'https://img.test/ofertas.jpg', imageAlt: 'Oferta gráfica', actionLabel: 'Ver ofertas', productId: null, collectionId: 'c-offers', startsAt: null, endsAt: null, isActive: true }],
  collections: [collection],
  portfolios: [{ id: 'pf1', name: 'Surtido semanal', slug: 'surtido-semanal', description: 'Lo esencial para tu semana', storeId: 's1', collectionId: 'c-offers', imageUrl: 'https://img.test/semana.jpg', imageAlt: 'Productos de temporada', sortOrder: 1, startsAt: null, endsAt: null, isActive: true }],
}

it('renders a single-image banner with a working collection CTA and API portfolios', async () => {
  const user = userEvent.setup()
  const requests: string[] = []
  server.use(
    gateway.query('StorefrontCategories', () => HttpResponse.json({ data: { categories: [] } })),
    gateway.query('Stores', () => HttpResponse.json({ data: { stores } })),
    gateway.query('StorefrontProducts', () => HttpResponse.json({ data: { products: [products[0]] } })),
    gateway.query('StorefrontContent', ({ variables }) => {
      expect(variables.storeId).toBe('s1')
      return HttpResponse.json({ data: { storefrontContent: content } })
    }),
    gateway.query('CollectionProducts', ({ variables }) => {
      requests.push(String(variables.collectionId))
      expect(variables.storeId).toBe('s1')
      return HttpResponse.json({ data: { collectionProducts: [products[0]] } })
    }),
  )
  const { router } = renderApp('/?store=s1')
  const banner = await screen.findByRole('region', { name: 'Promociones Pickaroo' })
  expect(within(banner).getAllByRole('img')).toHaveLength(1)
  expect(within(banner).getByRole('img', { name: 'Oferta gráfica' })).toBeVisible()
  expect(await screen.findByRole('link', { name: /Surtido semanal/ })).toBeVisible()

  await user.click(within(banner).getByRole('link', { name: /Ver ofertas/ }))
  expect(await screen.findByText('Manzanas Rojas')).toBeVisible()
  expect(requests).toContain('c-offers')
  expect(router.state.location.search).toContain('collection=ofertas')
})
