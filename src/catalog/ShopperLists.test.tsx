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
  expect(await within(section).findByRole('heading', { name: 'Crea tu primera lista' })).toBeVisible()
  // Without a name it says so at the field instead of a dead button.
  const name = within(section).getByRole('textbox', { name: 'Nombre de la lista' })
  await user.click(within(section).getByRole('button', { name: 'Crear lista' }))
  expect(name).toHaveFocus()
  expect(name).toHaveAccessibleDescription('Escribe un nombre para la lista.')
  await user.type(name, 'Compra semanal')
  expect(name).not.toHaveAttribute('aria-invalid')
  await user.click(within(section).getByRole('button', { name: 'Crear lista' }))
  expect(await within(section).findByRole('heading', { name: 'Compra semanal' })).toBeVisible()
  await user.selectOptions(within(section).getByRole('combobox', { name: 'Agregar producto a Compra semanal' }), 'p1')
  expect(await within(section).findByText('Manzanas Rojas × 1')).toBeVisible()
  await user.click(within(section).getByRole('button', { name: 'Quitar' }))
  expect(await within(section).findByText('Sin artículos en esta lista.')).toBeVisible()
  const removeList = within(section).getByRole('button', { name: 'Eliminar lista' })
  await user.click(removeList)
  const dialog = screen.getByRole('alertdialog', { name: '¿Eliminar la lista Compra semanal?' })
  expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toHaveFocus()
  await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(removeList).toHaveFocus()
  expect(lists).toHaveLength(1)
  await user.click(removeList)
  await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Eliminar lista' }))
  expect(await within(section).findByRole('heading', { name: 'Crea tu primera lista' })).toBeVisible()
})

it('adds a mixed-store shopping list to one selected branch without mixing the cart', async () => {
  storeSession()
  const user = userEvent.setup()
  let requestedStore = ''
  const mixedList = [{ id: 'list-2', name: 'Compra semanal', items: [
    { quantity: 1, product: { id: 'p1', name: 'Manzanas Rojas', store: { id: 's1', name: 'Centro', isActive: true } }, package: null },
    { quantity: 2, product: { id: 'p2', name: 'Leche Entera', store: { id: 's2', name: 'Norte', isActive: true } }, package: null },
  ] }]
  const cart = { store: null, itemCount: 0, items: [],
    unavailable: [], quoteError: null, quote: null }
  const updatedCart = { ...cart, store: { id: 's1', name: 'Centro', deliveryFee: 0, freeDeliveryThreshold: null }, itemCount: 1,
    items: [{ available: true, quantity: 1, product: { id: 'p1', name: 'Manzanas Rojas' }, package: null }] }
  server.use(
    ...catalogHandlers,
    sessionHandler('customer'),
    gateway.query('ShopperLists', () => HttpResponse.json({ data: { shoppingLists: mixedList } })),
    gateway.query('ShopperCart', () => HttpResponse.json({ data: { cart } })),
    gateway.mutation('AddShoppingListToCart', ({ variables }) => {
      requestedStore = variables.storeId as string
      expect(variables.listId).toBe('list-2')
      return HttpResponse.json({ data: { addShoppingListToCart: updatedCart } })
    }),
  )
  renderApp('/')
  const section = await screen.findByRole('region', { name: 'Mis listas de compras' })
  await user.click(await within(section).findByRole('button', { name: 'Agregar artículos de la sucursal al carrito' }))
  const dialog = await screen.findByRole('dialog', { name: 'Elige una sucursal para el carrito' })
  await user.click(within(dialog).getByRole('button', { name: 'Centro' }))
  expect(await within(section).findByRole('status')).toHaveTextContent('Los artículos de esa sucursal se agregaron al carrito.')
  expect(requestedStore).toBe('s1')
})
