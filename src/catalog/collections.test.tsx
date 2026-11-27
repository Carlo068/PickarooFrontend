import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { expect, it } from 'vitest'
import { gateway, products } from '../test/fixtures'
import { renderApp } from '../test/render'
import { server } from '../test/server'

it('opens distinct collections, finds offers beyond the first gateway page, and restores history', async () => {
  const items = Array.from({ length: 103 }, (_, i) => ({
    ...products[0], id: String(i),
    name: i === 100 ? 'Espresso molido' : i === 101 ? 'Arroz integral' : 'Artículo ' + i,
    category: { ...products[0].category, name: 'Otros' },
    activeDiscountPercent: i === 102 ? 15 : 0,
  }))
  server.use(gateway.query('StorefrontProducts', ({ variables }) => {
    expect(variables.storeId).toBe('s1')
    return HttpResponse.json({ data: { products: items.slice(variables.offset, variables.offset + variables.limit) } })
  }), gateway.query('StorefrontCategories', () => HttpResponse.json({ data: { categories: [] } })), gateway.query('Stores', () => HttpResponse.json({ data: { stores: [{ __typename: 'Store', id: 's1', name: 'Centro' }] } })))
  const user = userEvent.setup()
  const { router } = renderApp('/?store=s1')
  await user.click(screen.getByRole('link', { name: /Café y consentidos/ }))
  expect(await screen.findByText('Espresso molido')).toBeVisible()
  expect(screen.queryByText('Arroz integral')).toBeNull()
  await user.click(screen.getByRole('link', { name: /PARA TU DESPENSA/ }))
  expect(await screen.findByText('Arroz integral')).toBeVisible()
  expect(screen.queryByText('Espresso molido')).toBeNull()
  await user.click(screen.getByRole('link', { name: 'OFERTAS' }))
  expect(await screen.findByText('Artículo 102')).toBeVisible()
  expect(screen.queryByText('Arroz integral')).toBeNull()
  await act(async () => { await router.navigate(-1) })
  expect(await screen.findByText('Arroz integral')).toBeVisible()
  expect(router.state.location.search).toContain('collection=pantry')
  await user.click(screen.getByRole('link', { name: 'Limpiar filtros' }))
  expect(await screen.findByText('Artículo 0')).toBeVisible()
  expect(router.state.location.search).toBe('?store=s1')
})
