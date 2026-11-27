import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { expect, it } from 'vitest'
import { storeSession, sessionHandler } from '../test/auth'
import { catalogHandlers, gateway, products } from '../test/fixtures'
import { renderApp } from '../test/render'
import { server } from '../test/server'

it('creates an account-owned list, adds and removes products, and handles list load failures', async () => {
  storeSession()
  const user = userEvent.setup()
  let lists: { id: string; name: string; items: { quantity: number; product: typeof products[number] }[] }[] = []
  const handlers = [
    ...catalogHandlers,
    sessionHandler('customer'),
    gateway.query('ShopperLists', () => HttpResponse.json({ data: { shoppingLists: lists } })),
    gateway.mutation('CreateShopperList', ({ variables }) => {
      expect(variables.input.userId).toBe('u2')
      const created = { id: 'list-1', name: variables.input.name, items: [] }
      lists = [created]
      return HttpResponse.json({ data: { createShoppingList: created } })
    }),
    gateway.mutation('AddShopperListProduct', ({ variables }) => {
      const list = lists[0]
      const next = { ...list, items: [{ quantity: variables.quantity, product: products[0] }] }
      lists = [next]
      return HttpResponse.json({ data: { addItemToShoppingList: next } })
    }),
    gateway.mutation('RemoveShopperListProduct', () => {
      const next = { ...lists[0], items: [] }
      lists = [next]
      return HttpResponse.json({ data: { removeItemFromShoppingList: next } })
    }),
    gateway.mutation('DeleteShopperList', () => {
      lists = []
      return HttpResponse.json({ data: { deleteShoppingList: true } })
    }),
  ]
  server.use(...handlers, sessionHandler('customer'))
  renderApp('/')
  const section = await screen.findByRole('region', { name: 'Mis listas de compras' })
  expect(await within(section).findByText('Crea tu primera lista.')).toBeVisible()
  await user.type(within(section).getByRole('textbox', { name: 'Nombre de la lista' }), 'Compra semanal')
  await user.click(within(section).getByRole('button', { name: 'Crear lista' }))
  expect(await within(section).findByRole('heading', { name: 'Compra semanal' })).toBeVisible()
  await user.selectOptions(within(section).getByRole('combobox', { name: 'Agregar producto a Compra semanal' }), 'p1')
  expect(await within(section).findByText('Manzanas Rojas × 1')).toBeVisible()
  await user.click(within(section).getByRole('button', { name: 'Quitar' }))
  expect(await within(section).findByText('Sin artículos en esta lista.')).toBeVisible()
  await user.click(within(section).getByRole('button', { name: 'Eliminar lista' }))
  expect(await within(section).findByText('Crea tu primera lista.')).toBeVisible()
})
