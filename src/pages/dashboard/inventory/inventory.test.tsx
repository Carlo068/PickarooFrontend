import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { PAGE_SIZE } from '../../../dashboard/inventory/useStoreProducts'
import { storeChoiceKey } from '../../../dashboard/storeChoice'
import { formatMoney } from '../../../format'
import i18n from '../../../i18n'
import { allStores, logoutHandler, sessionHandler, storeSession } from '../../../test/auth'
import type { Kind } from '../../../test/auth'
import { catalogHandlers, gateway } from '../../../test/fixtures'
import { categories, inventoryGateway, makeProduct } from '../../../test/inventory'
import type { FakePackage, FakeProduct } from '../../../test/inventory'
import { ordersGateway } from '../../../test/orders'
import { renderApp } from '../../../test/render'
import { server } from '../../../test/server'

beforeEach(() => storeSession())

const PAGE = '/app/sucursal/inventario'
const storesHandler = () => gateway.query('Stores', () => HttpResponse.json({ data: { stores: allStores } }))
const location = () => screen.getByTestId('location').textContent
const rowOf = (name: string | RegExp) => screen.getByRole('row', { name })
const stockInput = (name: string) => screen.getByRole('spinbutton', { name: `Stock de ${name}` })
const saveButton = (name: string) => screen.getByRole('button', { name: `Guardar stock de ${name}` })
const names = () => within(screen.getByRole('table')).getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('rowheader')[0].textContent)

async function open(kind: Kind, products: FakeProduct[], route = PAGE, options: { packages?: FakePackage[]; overrides?: Record<string, unknown> } = {}) {
  const api = inventoryGateway(products, options.packages)
  server.use(sessionHandler(kind, options.overrides), storesHandler(), ...api.handlers)
  const result = renderApp(route)
  await screen.findByRole('navigation', { name: 'Menú del panel' })
  return { api, ...result }
}

const demo = () => [
  makeProduct('p1', { name: 'Arrachera', stock: 44, price: 289 }),
  makeProduct('p2', { name: 'Bistec', stock: 5 }),
  makeProduct('p3', { name: 'Chorizo', stock: 0, isActive: false }),
  makeProduct('p4', { name: 'Manzana', stock: 6, category: categories.frutas, unit: 'UNIDAD' }),
]

/** Types a value into a row's stock input. */
async function type(name: string, value: string) {
  const input = stockInput(name)
  const user = userEvent.setup()
  await user.clear(input)
  if (value) await user.type(input, value)
  return user
}

describe('store scope', () => {
  it('shows the empty state for a user without a store and asks for nothing', async () => {
    const { api } = await open('staff', demo(), PAGE, { overrides: { stores: [] } })
    expect(await screen.findByText('Todavía no tienes una sucursal asignada')).toBeInTheDocument()
    expect(api.calls.list).toHaveLength(0)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('asks an admin on "All stores" to pick a store instead of listing a merged inventory', async () => {
    const { api } = await open('admin', demo())
    expect(await screen.findByText('Elige una sucursal')).toBeInTheDocument()
    expect(api.calls.list).toHaveLength(0)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('lists the chosen store once an admin picks one', async () => {
    const { api } = await open('admin', [...demo(), makeProduct('n1', { name: 'Nopales', storeId: 's2' })])
    await screen.findByText('Elige una sucursal')
    await userEvent.setup().selectOptions(screen.getByRole('combobox', { name: 'Sucursal' }), 'Norte')
    await screen.findByRole('row', { name: /Nopales/ })
    expect(screen.queryByRole('row', { name: /Arrachera/ })).not.toBeInTheDocument()
    expect(api.calls.list.at(-1)?.storeId).toBe('s2')
  })

  it('waits for the store list of an admin who had a store saved, and loads that one', async () => {
    window.localStorage.setItem(storeChoiceKey('u4'), 's2')
    const { api } = await open('admin', [makeProduct('n1', { name: 'Nopales', storeId: 's2' }), makeProduct('c1', { name: 'Centro item' })])
    await screen.findByRole('row', { name: /Nopales/ })
    expect(api.calls.list.every((vars) => vars.storeId === 's2')).toBe(true)
  })

  it('works on the single store of a staff member, with inactive products included', async () => {
    const { api } = await open('staff', [...demo(), makeProduct('x', { name: 'De otra', storeId: 's2' })])
    await screen.findByRole('row', { name: /Arrachera/ })
    expect(screen.queryByRole('row', { name: /De otra/ })).not.toBeInTheDocument()
    expect(api.calls.list.every((vars) => vars.storeId === 's1')).toBe(true)
    expect(api.calls.list.every((vars) => Number(vars.limit) <= 100)).toBe(true)
  })
})

describe('list', () => {
  it('shows name, category, unit, price, active flag and stock', async () => {
    await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    expect(within(screen.getByRole('table')).getAllByRole('columnheader').map((h) => h.textContent))
      .toEqual(['Producto', 'Categoría', 'Unidad', 'Precio', 'Estado', 'Stock', 'Editar stock'])
    const row = rowOf(/Arrachera/)
    expect(within(row).getByText('Carnes')).toBeInTheDocument()
    expect(within(row).getByText('kg')).toBeInTheDocument()
    expect(within(row).getByText(formatMoney(289, 'es'))).toBeInTheDocument()
    expect(within(row).getByText('Activo')).toBeInTheDocument()
    expect(within(row).getByText('44 kg')).toBeInTheDocument()
    expect(stockInput('Arrachera')).toHaveValue(44)
  })

  it('renders inactive products with their flag, and the low and out-of-stock badges', async () => {
    await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    expect(within(rowOf(/Chorizo/)).getByText('Inactivo')).toBeInTheDocument()
    expect(within(rowOf(/Chorizo/)).getByText('Agotado')).toBeInTheDocument()
    expect(within(rowOf(/Bistec/)).getByText('Stock bajo')).toBeInTheDocument()
    expect(within(rowOf(/Arrachera/)).queryByText(/Stock bajo|Agotado/)).not.toBeInTheDocument()
    // The threshold is 5 included: 6 is not low.
    expect(within(rowOf(/Manzana/)).queryByText(/Stock bajo|Agotado/)).not.toBeInTheDocument()
  })

  it('uses plural-aware, translated units in both languages', async () => {
    await open('staff', [makeProduct('a', { name: 'Uno', unit: 'UNIDAD', stock: 1 }), makeProduct('b', { name: 'Varios', unit: 'UNIDAD', stock: 3 }), makeProduct('c', { name: 'Leche', unit: 'LITRO', stock: 2 })])
    await screen.findByRole('row', { name: /Uno/ })
    expect(within(rowOf(/Uno/)).getByText('1 unidad')).toBeInTheDocument()
    expect(within(rowOf(/Varios/)).getByText('3 unidades')).toBeInTheDocument()
    expect(within(rowOf(/Leche/)).getByText('2 l')).toBeInTheDocument()
    await act(() => i18n.changeLanguage('en'))
    expect(within(rowOf(/Uno/)).getByText('1 unit')).toBeInTheDocument()
    expect(within(rowOf(/Varios/)).getByText('3 units')).toBeInTheDocument()
    expect(within(rowOf(/Leche/)).getByText('2 l')).toBeInTheDocument()
  })

  it('says so when nothing matches', async () => {
    await open('staff', demo(), `${PAGE}?q=zzz`)
    expect(await screen.findByText('Ningún producto coincide con estos filtros.')).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Quitar filtros' }))
    expect(await screen.findByRole('row', { name: /Arrachera/ })).toBeInTheDocument()
  })

  it('says so when the store has no products', async () => {
    await open('staff', [])
    expect(await screen.findByText('Esta sucursal aún no tiene productos.')).toBeInTheDocument()
  })

  it('translates a load error and retries', async () => {
    const api = inventoryGateway(demo())
    let fail = true
    server.use(
      sessionHandler('staff'),
      gateway.query('InventoryProducts', () => (fail ? HttpResponse.error() : undefined)),
      ...api.handlers,
    )
    renderApp(PAGE)
    expect(await screen.findByText(/No pudimos cargar el inventario/)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('No pudimos conectar con el servidor')
    fail = false
    await userEvent.setup().click(screen.getByRole('button', { name: 'Reintentar' }))
    await screen.findByRole('row', { name: /Arrachera/ })
  })

  it('the refresh button reloads on demand', async () => {
    const { api } = await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    const before = api.calls.list.length
    api.products[0].stock = 12
    await userEvent.setup().click(screen.getByRole('button', { name: 'Actualizar' }))
    await waitFor(() => expect(api.calls.list.length).toBeGreaterThan(before))
    await waitFor(() => expect(within(rowOf(/Arrachera/)).getByText('12 kg')).toBeInTheDocument())
  })
})

describe('filters', () => {
  it('filters by category on the API and keeps it in the URL', async () => {
    const { api } = await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    const select = screen.getByRole('combobox', { name: 'Categoría' })
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Todas las categorías', 'Carnes', 'Frutas'])
    await userEvent.setup().selectOptions(select, 'Frutas')
    await waitFor(() => expect(screen.queryByRole('row', { name: /Arrachera/ })).not.toBeInTheDocument())
    expect(screen.getByRole('row', { name: /Manzana/ })).toBeInTheDocument()
    expect(api.calls.list.at(-1)?.categoryId).toBe('k2')
    expect(location()).toBe(`${PAGE}?category=k2`)
  })

  it('searches by name on the API and keeps it in the URL', async () => {
    const { api } = await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    await userEvent.setup().type(screen.getByRole('searchbox', { name: 'Buscar por nombre' }), 'bis')
    await waitFor(() => expect(location()).toBe(`${PAGE}?q=bis`))
    await waitFor(() => expect(screen.queryByRole('row', { name: /Arrachera/ })).not.toBeInTheDocument())
    await waitFor(() => expect(names()).toEqual(['Bistec']))
    expect(api.calls.list.at(-1)?.search).toBe('bis')
  })

  it('"Solo stock bajo" keeps products with 5 or less, out-of-stock included', async () => {
    await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    await userEvent.setup().click(screen.getByRole('checkbox', { name: 'Solo stock bajo' }))
    expect(names()).toEqual(['Bistec', 'Chorizo'])
    expect(location()).toBe(`${PAGE}?low=1`)
  })

  it('sorts by name by default and by lowest stock first', async () => {
    await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    expect(names()).toEqual(['Arrachera', 'Bistec', 'Chorizo', 'Manzana'])
    await userEvent.setup().selectOptions(screen.getByRole('combobox', { name: 'Ordenar por' }), 'Stock (menor primero)')
    expect(names()).toEqual(['Chorizo', 'Bistec', 'Manzana', 'Arrachera'])
    expect(location()).toBe(`${PAGE}?sort=stock`)
  })

  it('restores every filter from the URL', async () => {
    const { api } = await open('staff', demo(), `${PAGE}?category=k1&q=i&low=1&sort=stock`)
    await waitFor(() => expect(names()).toEqual(['Chorizo', 'Bistec']))
    expect(screen.getByRole('combobox', { name: 'Categoría' })).toHaveValue('k1')
    expect(screen.getByRole('searchbox', { name: 'Buscar por nombre' })).toHaveValue('i')
    expect(screen.getByRole('checkbox', { name: 'Solo stock bajo' })).toBeChecked()
    expect(screen.getByRole('combobox', { name: 'Ordenar por' })).toHaveValue('stock')
    expect(api.calls.list.at(-1)).toMatchObject({ categoryId: 'k1', search: 'i' })
  })

  it('loads more products page by page', async () => {
    const many = Array.from({ length: PAGE_SIZE + 10 }, (_, i) => makeProduct(`m${i}`, { name: `Prod ${String(i).padStart(3, '0')}` }))
    const { api } = await open('staff', many)
    await screen.findByRole('row', { name: /Prod 000/ })
    expect(names()).toHaveLength(PAGE_SIZE)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Cargar más' }))
    await waitFor(() => expect(names()).toHaveLength(PAGE_SIZE + 10))
    expect(screen.queryByRole('button', { name: 'Cargar más' })).not.toBeInTheDocument()
    expect(api.calls.list.at(-1)?.offset).toBe(PAGE_SIZE)
  })

  it('warns that the low-stock and sort filters only cover the loaded products while more exist', async () => {
    const many = Array.from({ length: PAGE_SIZE + 1 }, (_, i) => makeProduct(`m${i}`, { name: `Prod ${String(i).padStart(3, '0')}` }))
    await open('staff', many)
    await screen.findByRole('row', { name: /Prod 000/ })
    expect(screen.queryByText(/solo aplican a los productos ya cargados/)).not.toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('checkbox', { name: 'Solo stock bajo' }))
    expect(screen.getByText(/solo aplican a los productos ya cargados/)).toBeInTheDocument()
  })
})

describe('stock editing', () => {
  it('saves a valid value, updates the row and shows a brief confirmation', async () => {
    const { api } = await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    expect(saveButton('Arrachera')).toBeDisabled()
    const user = await type('Arrachera', '7')
    expect(saveButton('Arrachera')).toBeEnabled()
    await user.click(saveButton('Arrachera'))
    await waitFor(() => expect(within(rowOf(/Arrachera/)).getByText('7 kg')).toBeInTheDocument())
    expect(api.calls.saves).toEqual([{ id: 'p1', stock: 7 }])
    expect(within(rowOf(/Arrachera/)).getByRole('status')).toHaveTextContent('Guardado')
    expect(stockInput('Arrachera')).toHaveValue(7)
    expect(saveButton('Arrachera')).toBeDisabled()
  })

  it('accepts zero', async () => {
    const { api } = await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    const user = await type('Arrachera', '0')
    await user.click(saveButton('Arrachera'))
    await waitFor(() => expect(within(rowOf(/Arrachera/)).getByText('Agotado')).toBeInTheDocument())
    expect(api.calls.saves).toEqual([{ id: 'p1', stock: 0 }])
  })

  it('the - and + steppers change the value by one and stop at zero', async () => {
    await open('staff', [makeProduct('a', { name: 'Poco', stock: 1 })])
    await screen.findByRole('row', { name: /Poco/ })
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Aumentar stock de Poco' }))
    expect(stockInput('Poco')).toHaveValue(2)
    expect(saveButton('Poco')).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Disminuir stock de Poco' }))
    await user.click(screen.getByRole('button', { name: 'Disminuir stock de Poco' }))
    expect(stockInput('Poco')).toHaveValue(0)
    expect(screen.getByRole('button', { name: 'Disminuir stock de Poco' })).toBeDisabled()
  })

  it.each([
    ['negative', '-3'],
    ['decimal', '2.5'],
    ['empty', ''],
  ])('blocks a %s value before sending, with a translated hint', async (_label, value) => {
    const { api } = await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    expect(screen.queryByText('Escribe un número entero, 0 o más.')).not.toBeInTheDocument()
    const user = await type('Arrachera', value)
    expect(within(rowOf(/Arrachera/)).getByText('Escribe un número entero, 0 o más.')).toBeInTheDocument()
    expect(stockInput('Arrachera')).toHaveAttribute('aria-invalid', 'true')
    expect(saveButton('Arrachera')).toBeDisabled()
    await user.type(stockInput('Arrachera'), '{Enter}')
    expect(api.calls.saves).toHaveLength(0)
  })

  it('the hint is translated to English too', async () => {
    await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    await act(() => i18n.changeLanguage('en'))
    const input = screen.getByRole('spinbutton', { name: 'Stock of Arrachera' })
    await userEvent.setup().clear(input)
    await userEvent.setup().type(input, '1.5')
    expect(screen.getByText('Enter a whole number, 0 or more.')).toBeInTheDocument()
  })

  it('Enter saves', async () => {
    const { api } = await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    const user = await type('Arrachera', '20')
    await user.type(stockInput('Arrachera'), '{Enter}')
    await waitFor(() => expect(within(rowOf(/Arrachera/)).getByText('20 kg')).toBeInTheDocument())
    expect(api.calls.saves).toEqual([{ id: 'p1', stock: 20 }])
  })

  it('Escape goes back to the saved value without saving', async () => {
    const { api } = await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    const user = await type('Arrachera', '99')
    expect(stockInput('Arrachera')).toHaveValue(99)
    await user.type(stockInput('Arrachera'), '{Escape}')
    expect(stockInput('Arrachera')).toHaveValue(44)
    expect(saveButton('Arrachera')).toBeDisabled()
    expect(api.calls.saves).toHaveLength(0)
    expect(screen.queryByText(/cambio sin guardar|cambios sin guardar/)).not.toBeInTheDocument()
  })

  it('disables the row while it saves and allows one save at a time', async () => {
    const { api } = await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    let release = () => {}
    api.hold.until = new Promise<void>((resolve) => { release = resolve })
    const user = await type('Arrachera', '30')
    await user.click(saveButton('Arrachera'))
    await waitFor(() => expect(stockInput('Arrachera')).toBeDisabled())
    expect(saveButton('Arrachera')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Aumentar stock de Arrachera' })).toBeDisabled()
    // Another row stays editable.
    expect(stockInput('Bistec')).toBeEnabled()
    await user.click(saveButton('Arrachera'))
    await user.keyboard('{Enter}')
    expect(api.calls.saves).toHaveLength(1)
    release()
    await waitFor(() => expect(stockInput('Arrachera')).toBeEnabled())
    expect(api.calls.saves).toHaveLength(1)
    expect(within(rowOf(/Arrachera/)).getByText('30 kg')).toBeInTheDocument()
  })

  it.each([
    ['INVALID_STOCK', {}, 'El stock debe ser un número entero de cero o más.'],
    ['FORBIDDEN', { reason: 'STORE_NOT_ASSIGNED' }, 'Esa sucursal no está asignada a tu cuenta.'],
    ['NOT_FOUND', { entity: 'PRODUCT' }, 'No encontramos lo que buscas. Puede que ya no exista.'],
  ])('shows the %s error on the row, translated, and keeps the edit', async (code, extensions, text) => {
    const { api } = await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    api.fail.next = { code, extensions }
    const user = await type('Arrachera', '12')
    await user.click(saveButton('Arrachera'))
    const alert = await within(rowOf(/Arrachera/)).findByRole('alert')
    expect(alert).toHaveTextContent(text)
    expect(alert).not.toHaveTextContent('Mensaje interno del API')
    expect(stockInput('Arrachera')).toHaveValue(12)
    expect(stockInput('Arrachera')).toBeEnabled()
    // Retrying works and clears the error.
    await user.click(saveButton('Arrachera'))
    await waitFor(() => expect(within(rowOf(/Arrachera/)).getByText('12 kg')).toBeInTheDocument())
    expect(within(rowOf(/Arrachera/)).queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows a network failure on the row and keeps the edit', async () => {
    await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    server.use(gateway.mutation('SetProductStock', () => HttpResponse.error()))
    const user = await type('Arrachera', '12')
    await user.click(saveButton('Arrachera'))
    expect(await within(rowOf(/Arrachera/)).findByRole('alert')).toHaveTextContent('No pudimos conectar con el servidor')
    expect(stockInput('Arrachera')).toHaveValue(12)
    expect(saveButton('Arrachera')).toBeEnabled()
  })

  it('editing again clears the previous error', async () => {
    const { api } = await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    api.fail.next = { code: 'INVALID_STOCK' }
    const user = await type('Arrachera', '12')
    await user.click(saveButton('Arrachera'))
    await within(rowOf(/Arrachera/)).findByRole('alert')
    await user.click(screen.getByRole('button', { name: 'Aumentar stock de Arrachera' }))
    expect(within(rowOf(/Arrachera/)).queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('unsaved changes', () => {
  const unload = () => {
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    return event.defaultPrevented
  }

  it('asks for confirmation before leaving the page while an edit is unsaved', async () => {
    await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    expect(unload()).toBe(false)
    const user = await type('Arrachera', '10')
    expect(screen.getByText('Tienes 1 cambio sin guardar.')).toBeInTheDocument()
    expect(unload()).toBe(true)
    await user.type(stockInput('Bistec'), '1')
    expect(screen.getByText('Tienes 2 cambios sin guardar.')).toBeInTheDocument()
  })

  it('stops asking once the edit is saved or reverted', async () => {
    await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    const user = await type('Arrachera', '10')
    await user.click(saveButton('Arrachera'))
    await waitFor(() => expect(within(rowOf(/Arrachera/)).getByText('10 kg')).toBeInTheDocument())
    expect(unload()).toBe(false)
    await type('Bistec', '9')
    expect(unload()).toBe(true)
    await user.type(stockInput('Bistec'), '{Escape}')
    expect(unload()).toBe(false)
  })

  it('typing the saved value back is not an unsaved change', async () => {
    await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    await type('Arrachera', '44')
    expect(unload()).toBe(false)
  })

  it('does not ask once the page is left', async () => {
    const { unmount } = await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    await type('Arrachera', '10')
    expect(unload()).toBe(true)
    unmount()
    expect(unload()).toBe(false)
  })
})

describe('leaving with unsaved edits', () => {
  const dialog = () => screen.findByRole('alertdialog', { name: 'Tienes cambios sin guardar: ¿salir sin guardar?' })
  const noDialog = () => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  const sidebarLink = (name: string) => within(screen.getByRole('navigation', { name: 'Menú del panel' })).getByRole('link', { name })
  const ORDERS = '/app/sucursal/pedidos'

  beforeEach(() => {
    server.use(...ordersGateway([]).handlers, ...catalogHandlers)
  })

  it('asks before a sidebar link leaves, and "Quedarme" keeps the page, the edit and the focus on the link', async () => {
    const { api } = await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    const user = await type('Arrachera', '10')
    await user.click(sidebarLink('Pedidos de sucursal'))
    const box = await dialog()
    expect(box).toHaveAttribute('aria-modal', 'true')
    expect(within(box).getByText('Lo que no hayas guardado se perderá.')).toBeInTheDocument()
    expect(within(box).getByRole('button', { name: 'Quedarme' })).toHaveFocus()
    expect(location()).toBe(PAGE)

    await user.click(within(box).getByRole('button', { name: 'Quedarme' }))
    await waitFor(noDialog)
    expect(location()).toBe(PAGE)
    expect(stockInput('Arrachera')).toHaveValue(10)
    expect(screen.getByText('Tienes 1 cambio sin guardar.')).toBeInTheDocument()
    expect(sidebarLink('Pedidos de sucursal')).toHaveFocus()
    expect(api.calls.saves).toEqual([])
  })

  it('"Salir sin guardar" goes where the link pointed and saves nothing', async () => {
    const { api } = await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    const user = await type('Arrachera', '10')
    await user.click(sidebarLink('Pedidos de sucursal'))
    await user.click(within(await dialog()).getByRole('button', { name: 'Salir sin guardar' }))
    await waitFor(() => expect(location()).toBe(ORDERS))
    noDialog()
    expect(api.calls.saves).toEqual([])
    // Back on the inventory the edit is gone, and so is the guard.
    await user.click(sidebarLink('Inventario'))
    await screen.findByRole('row', { name: /Arrachera/ })
    expect(stockInput('Arrachera')).toHaveValue(44)
    expect(screen.queryByText(/sin guardar\./)).not.toBeInTheDocument()
  })

  it('guards the header link to the store too', async () => {
    await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    const user = await type('Arrachera', '10')
    await user.click(screen.getByRole('link', { name: 'Ir a la tienda' }))
    const box = await dialog()
    expect(location()).toBe(PAGE)
    await user.click(within(box).getByRole('button', { name: 'Salir sin guardar' }))
    await waitFor(() => expect(location()).toBe('/'))
  })

  it('Escape means stay, and gives focus back to the link', async () => {
    await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    const user = await type('Arrachera', '10')
    await user.click(screen.getByRole('link', { name: 'Ir a la tienda' }))
    await dialog()
    await user.keyboard('{Escape}')
    await waitFor(noDialog)
    expect(location()).toBe(PAGE)
    expect(stockInput('Arrachera')).toHaveValue(10)
    expect(screen.getByRole('link', { name: 'Ir a la tienda' })).toHaveFocus()
  })

  it('keeps Tab inside the dialog', async () => {
    await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    const user = await type('Arrachera', '10')
    await user.click(sidebarLink('Pedidos de sucursal'))
    const box = await dialog()
    const stay = within(box).getByRole('button', { name: 'Quedarme' })
    const leave = within(box).getByRole('button', { name: 'Salir sin guardar' })
    expect(stay).toHaveFocus()
    await user.tab()
    expect(leave).toHaveFocus()
    await user.tab()
    expect(stay).toHaveFocus()
    await user.tab({ shift: true })
    expect(leave).toHaveFocus()
  })

  it('stays when the backdrop is clicked', async () => {
    await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    const user = await type('Arrachera', '10')
    await user.click(sidebarLink('Pedidos de sucursal'))
    const box = await dialog()
    await user.click(box.previousElementSibling as HTMLElement)
    await waitFor(noDialog)
    expect(location()).toBe(PAGE)
  })

  it('is translated to English', async () => {
    await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    const user = await type('Arrachera', '10')
    await act(() => i18n.changeLanguage('en'))
    await user.click(screen.getByRole('link', { name: 'Go to the store' }))
    const box = await screen.findByRole('alertdialog', { name: 'You have unsaved changes: leave without saving?' })
    expect(within(box).getByText("Anything you haven't saved will be lost.")).toBeInTheDocument()
    expect(within(box).getByRole('button', { name: 'Stay' })).toBeInTheDocument()
    expect(within(box).getByRole('button', { name: 'Leave without saving' })).toBeInTheDocument()
  })

  it('asks on the browser back button too, and a second back after "Quedarme" can leave', async () => {
    const { router } = await open('staff', demo(), '/app')
    const user = userEvent.setup()
    await user.click(sidebarLink('Inventario'))
    await screen.findByRole('row', { name: /Arrachera/ })
    await type('Arrachera', '10')
    await act(() => router.navigate(-1))
    const box = await dialog()
    await user.click(within(box).getByRole('button', { name: 'Quedarme' }))
    await waitFor(noDialog)
    expect(location()).toBe(PAGE)
    expect(stockInput('Arrachera')).toHaveValue(10)

    await act(() => router.navigate(-1))
    await user.click(within(await dialog()).getByRole('button', { name: 'Salir sin guardar' }))
    await waitFor(() => expect(location()).toBe('/app'))
  })

  it('never asks without an unsaved edit: none made, typed back, reverted or saved', async () => {
    await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    const user = userEvent.setup()
    await type('Arrachera', '44')
    await user.click(sidebarLink('Pedidos de sucursal'))
    await waitFor(() => expect(location()).toBe(ORDERS))
    noDialog()

    await user.click(sidebarLink('Inventario'))
    await screen.findByRole('row', { name: /Arrachera/ })
    await type('Bistec', '9')
    await user.type(stockInput('Bistec'), '{Escape}')
    await user.click(sidebarLink('Pedidos de sucursal'))
    await waitFor(() => expect(location()).toBe(ORDERS))
    noDialog()

    await user.click(sidebarLink('Inventario'))
    await screen.findByRole('row', { name: /Arrachera/ })
    await type('Arrachera', '10')
    await user.click(saveButton('Arrachera'))
    await waitFor(() => expect(within(rowOf(/Arrachera/)).getByText('10 kg')).toBeInTheDocument())
    await user.click(sidebarLink('Pedidos de sucursal'))
    await waitFor(() => expect(location()).toBe(ORDERS))
    noDialog()
  })

  it('does not ask for a move inside the page: a filter, or the sidebar link to the page itself', async () => {
    await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    const user = await type('Arrachera', '10')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Categoría' }), 'Frutas')
    await waitFor(() => expect(location()).toBe(`${PAGE}?category=k2`))
    noDialog()
    await user.click(sidebarLink('Inventario'))
    await waitFor(() => expect(location()).toBe(PAGE))
    noDialog()
    expect(screen.getByText('Tienes 1 cambio sin guardar.')).toBeInTheDocument()
  })

  it('goes on by itself when the last edit is saved while the dialog is open', async () => {
    const { api } = await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    const release = gate()
    api.hold.until = release.until
    const user = await type('Arrachera', '10')
    await user.click(saveButton('Arrachera'))
    await waitFor(() => expect(api.calls.saves).toEqual([{ id: 'p1', stock: 10 }]))
    await user.click(sidebarLink('Pedidos de sucursal'))
    await dialog()
    release.open()
    await waitFor(() => expect(location()).toBe(ORDERS))
    noDialog()
  })

  it('does not strand the dialog when the user signs out with an edit open', async () => {
    server.use(logoutHandler())
    await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    const user = await type('Arrachera', '10')
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    await waitFor(() => expect(location()).toBe('/login'))
    noDialog()
  })
})

describe('packages panel', () => {
  const packages = (): FakePackage[] => [
    {
      id: 'k1', storeId: 's1', name: 'Paquete Asado', isActive: true, availableStock: 3,
      items: [{ productId: 'p1', quantity: 2 }, { productId: 'p2', quantity: 1 }],
    },
    { id: 'k2', storeId: 's1', name: 'Paquete Viejo', isActive: false, availableStock: 0, items: [{ productId: 'p3', quantity: 1 }, { productId: 'p4', quantity: 1 }] },
    { id: 'k3', storeId: 's2', name: 'Paquete Norte', isActive: true, availableStock: 9, items: [{ productId: 'p1', quantity: 1 }, { productId: 'p2', quantity: 1 }] },
  ]
  const panel = () => screen.getByRole('region', { name: 'Paquetes' })
  const panelReady = () => screen.findByRole('region', { name: 'Paquetes' })

  it('lists the store\'s packages with their derived stock and the limiting product, read-only', async () => {
    await open('staff', demo(), PAGE, { packages: packages() })
    await screen.findByRole('row', { name: /Arrachera/ })
    await panelReady()
    expect(within(panel()).queryByText('Paquete Norte')).not.toBeInTheDocument()
    const asado = within(panel()).getByText('Paquete Asado').closest('li') as HTMLElement
    expect(within(asado).getByText('3 paquetes disponibles')).toBeInTheDocument()
    // Bistec (5 in stock, 1 per package) allows 5, Arrachera (44, 2 per package) allows 22: Bistec limits.
    expect(within(asado).getByText('Limita Bistec: 5 kg en stock, 1 por paquete')).toBeInTheDocument()
    expect(within(panel()).getByText(/El stock de un paquete sale de sus productos/)).toBeInTheDocument()
    expect(within(panel()).queryByRole('spinbutton')).not.toBeInTheDocument()
    expect(within(panel()).queryByRole('button')).not.toBeInTheDocument()
    const viejo = within(panel()).getByText('Paquete Viejo').closest('li') as HTMLElement
    expect(within(viejo).getByText('(Inactivo)')).toBeInTheDocument()
    expect(within(viejo).getByText('0 paquetes disponibles')).toBeInTheDocument()
    // The inactive product allows none, so it limits the package.
    expect(within(viejo).getByText(/Limita Chorizo/)).toBeInTheDocument()
  })

  it('says so when the store has no packages, and is translated to English', async () => {
    await open('staff', demo(), PAGE, { packages: [] })
    await panelReady()
    expect(within(panel()).getByText('Esta sucursal no tiene paquetes.')).toBeInTheDocument()
    await act(() => i18n.changeLanguage('en'))
    expect(screen.getByRole('region', { name: 'Packages' })).toHaveTextContent('This store has no packages.')
  })

  it('reloads the packages after a stock is saved', async () => {
    const { api } = await open('staff', demo(), PAGE, { packages: packages() })
    await screen.findByRole('row', { name: /Arrachera/ })
    await panelReady()
    const before = api.calls.store.length
    const user = await type('Arrachera', '50')
    await user.click(saveButton('Arrachera'))
    await waitFor(() => expect(api.calls.store.length).toBeGreaterThan(before))
  })
})

describe('phone layout', () => {
  it('shows cards instead of a table below the wide breakpoint, with the same editor', async () => {
    const original = window.matchMedia
    window.matchMedia = ((query: string) => ({
      matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia
    try {
      const { api } = await open('staff', demo())
      const list = await screen.findByRole('list', { name: 'Productos' })
      expect(screen.queryByRole('table')).not.toBeInTheDocument()
      const card = within(list).getAllByRole('listitem')[0]
      expect(within(card).getByText('Arrachera')).toBeInTheDocument()
      expect(within(card).getByText('Carnes', { exact: false })).toBeInTheDocument()
      const user = userEvent.setup()
      await user.clear(stockInput('Arrachera'))
      await user.type(stockInput('Arrachera'), '8')
      await user.click(saveButton('Arrachera'))
      await waitFor(() => expect(api.calls.saves).toEqual([{ id: 'p1', stock: 8 }]))
    } finally {
      window.matchMedia = original
    }
  })
})

/** A promise to hold a request with, and the function that lets it go. */
function gate() {
  let open = () => {}
  const until = new Promise<void>((resolve) => { open = resolve })
  return { until, open }
}

const pause = (ms = 50) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)) })

const manyProducts = (count: number) =>
  Array.from({ length: count }, (_, i) => makeProduct(`m${i}`, { name: `Prod ${String(i).padStart(3, '0')}` }))

describe('saves that overlap a load', () => {
  it('a save landing during "load more" is kept when the page arrives', async () => {
    const { api } = await open('staff', manyProducts(PAGE_SIZE + 10))
    await screen.findByRole('row', { name: /Prod 000/ })
    const release = gate()
    api.holdList.until = release.until
    api.holdList.when = (vars) => Number(vars.offset) > 0
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Cargar más' }))
    await screen.findByRole('button', { name: 'Cargando...' })
    await type('Prod 000', '10')
    await user.click(saveButton('Prod 000'))
    await waitFor(() => expect(within(rowOf(/Prod 000/)).getByText('10 kg')).toBeInTheDocument())
    release.open()
    await waitFor(() => expect(names()).toHaveLength(PAGE_SIZE + 10))
    expect(within(rowOf(/Prod 000/)).getByText('10 kg')).toBeInTheDocument()
    expect(stockInput('Prod 000')).toHaveValue(10)
    expect(api.products[0].stock).toBe(10)
  })

  it('a save landing during a refresh is not overwritten by the older read', async () => {
    const { api } = await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    const release = gate()
    api.holdList.until = release.until
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Actualizar' }))
    await screen.findByRole('button', { name: 'Actualizando...' })
    await type('Arrachera', '10')
    await user.click(saveButton('Arrachera'))
    await waitFor(() => expect(within(rowOf(/Arrachera/)).getByText('10 kg')).toBeInTheDocument())
    release.open()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Actualizar' })).toBeEnabled())
    expect(within(rowOf(/Arrachera/)).getByText('10 kg')).toBeInTheDocument()
    expect(within(rowOf(/Bistec/)).getByText('5 kg')).toBeInTheDocument()
    expect(api.products[0].stock).toBe(10)
  })
})

describe('loads that are discarded', () => {
  it('a debounced search firing while "load more" is in flight leaves no stale page and no duplicates', async () => {
    const { api } = await open('staff', manyProducts(PAGE_SIZE + 10))
    await screen.findByRole('row', { name: /Prod 000/ })
    const release = gate()
    api.holdList.until = release.until
    api.holdList.when = (vars) => Number(vars.offset) > 0 && !vars.search
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Cargar más' }))
    await screen.findByRole('button', { name: 'Cargando...' })
    await user.type(screen.getByRole('searchbox', { name: 'Buscar por nombre' }), 'Prod 00')
    await waitFor(() => expect(names()).toHaveLength(10))
    release.open()
    await pause()
    const shown = names()
    expect(shown).toEqual(Array.from({ length: 10 }, (_, i) => `Prod ${String(i).padStart(3, '0')}`))
    expect(new Set(shown).size).toBe(shown.length)
    expect(screen.queryByRole('button', { name: 'Cargar más' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cargando...' })).not.toBeInTheDocument()
  })

  it('a store switch with a save in flight applies nothing to the new store', async () => {
    const { api } = await open('admin', [...demo(), makeProduct('n1', { name: 'Nopales', storeId: 's2', stock: 9 })])
    await screen.findByText('Elige una sucursal')
    const user = userEvent.setup()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Sucursal' }), 'Centro')
    await screen.findByRole('row', { name: /Arrachera/ })
    const release = gate()
    api.hold.until = release.until
    await type('Arrachera', '30')
    await user.click(saveButton('Arrachera'))
    await waitFor(() => expect(api.calls.saves).toHaveLength(1))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Sucursal' }), 'Norte')
    await screen.findByRole('row', { name: /Nopales/ })
    release.open()
    await waitFor(() => expect(api.products[0].stock).toBe(30))
    await pause()
    expect(names()).toEqual(['Nopales'])
    expect(within(rowOf(/Nopales/)).getByText('9 kg')).toBeInTheDocument()
    expect(screen.queryByText('Guardado')).not.toBeInTheDocument()
    expect(screen.queryByText(/cambio sin guardar|cambios sin guardar/)).not.toBeInTheDocument()
    expect(api.calls.saves).toEqual([{ id: 'p1', stock: 30 }])
  })

  it('"load more" and then a refresh leaves the flags consistent and the list whole', async () => {
    const { api } = await open('staff', manyProducts(PAGE_SIZE + 10))
    await screen.findByRole('row', { name: /Prod 000/ })
    const release = gate()
    api.holdList.until = release.until
    api.holdList.when = (vars) => Number(vars.offset) > 0
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Cargar más' }))
    await screen.findByRole('button', { name: 'Cargando...' })
    await user.click(screen.getByRole('button', { name: 'Actualizar' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Actualizar' })).toBeEnabled())
    // The refresh replaced the discarded "load more": the button is back and usable.
    expect(screen.getByRole('button', { name: 'Cargar más' })).toBeEnabled()
    release.open()
    await pause()
    expect(names()).toHaveLength(PAGE_SIZE)
    api.holdList.until = null
    await user.click(screen.getByRole('button', { name: 'Cargar más' }))
    await waitFor(() => expect(names()).toHaveLength(PAGE_SIZE + 10))
    expect(new Set(names()).size).toBe(PAGE_SIZE + 10)
  })

  it('a refresh and then "load more" waits: the button is disabled and the refresh finishes', async () => {
    const { api } = await open('staff', manyProducts(PAGE_SIZE + 10))
    await screen.findByRole('row', { name: /Prod 000/ })
    const release = gate()
    api.holdList.until = release.until
    api.holdList.when = (vars) => Number(vars.offset) === 0
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Actualizar' }))
    await screen.findByRole('button', { name: 'Actualizando...' })
    expect(screen.getByRole('button', { name: 'Cargar más' })).toBeDisabled()
    release.open()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Actualizar' })).toBeEnabled())
    expect(screen.getByRole('button', { name: 'Cargar más' })).toBeEnabled()
    expect(names()).toHaveLength(PAGE_SIZE)
  })
})

describe('drafts while the server moves', () => {
  it('a refetch that reorders the rows keeps the draft on the same product', async () => {
    const { api } = await open('staff', demo(), `${PAGE}?sort=stock`)
    await screen.findByRole('row', { name: /Arrachera/ })
    expect(names()).toEqual(['Chorizo', 'Bistec', 'Manzana', 'Arrachera'])
    const user = await type('Manzana', '77')
    // Bistec jumps to the end, and the server returns the rows in another order.
    api.products[1].stock = 500
    api.products.reverse()
    await user.click(screen.getByRole('button', { name: 'Actualizar' }))
    await waitFor(() => expect(names()).toEqual(['Chorizo', 'Manzana', 'Arrachera', 'Bistec']))
    expect(stockInput('Manzana')).toHaveValue(77)
    expect(stockInput('Bistec')).toHaveValue(500)
    expect(stockInput('Arrachera')).toHaveValue(44)
    await user.click(saveButton('Manzana'))
    await waitFor(() => expect(api.calls.saves).toEqual([{ id: 'p4', stock: 77 }]))
  })

  it('warns when the server value changed under a draft, and can take it', async () => {
    const { api } = await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    const user = await type('Arrachera', '60')
    expect(within(rowOf(/Arrachera/)).queryByRole('note')).not.toBeInTheDocument()
    api.products[0].stock = 12
    await user.click(screen.getByRole('button', { name: 'Actualizar' }))
    const hint = await within(rowOf(/Arrachera/)).findByRole('note')
    expect(hint).toHaveTextContent('Cambió en el servidor a 12 mientras editabas.')
    expect(stockInput('Arrachera')).toHaveValue(60)
    expect(within(rowOf(/Bistec/)).queryByRole('note')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Usar el stock del servidor para Arrachera' }))
    expect(stockInput('Arrachera')).toHaveValue(12)
    expect(within(rowOf(/Arrachera/)).queryByRole('note')).not.toBeInTheDocument()
    expect(api.calls.saves).toHaveLength(0)
  })

  it('still saves the draft after the warning, and the hint is translated to English', async () => {
    const { api } = await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    const user = await type('Arrachera', '60')
    api.products[0].stock = 12
    await user.click(screen.getByRole('button', { name: 'Actualizar' }))
    await within(rowOf(/Arrachera/)).findByRole('note')
    await act(() => i18n.changeLanguage('en'))
    expect(within(rowOf(/Arrachera/)).getByRole('note')).toHaveTextContent('Changed on the server to 12 while you were editing.')
    expect(screen.getByRole('button', { name: 'Use the server stock for Arrachera' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save stock of Arrachera' }))
    await waitFor(() => expect(api.calls.saves).toEqual([{ id: 'p1', stock: 60 }]))
    await waitFor(() => expect(within(rowOf(/Arrachera/)).queryByRole('note')).not.toBeInTheDocument())
  })
})

describe('drafts hidden by filters', () => {
  const unload = () => {
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)
    return event.defaultPrevented
  }

  it('counts them in the banner, keeps the leave guard, and "Mostrar" clears the filters', async () => {
    await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    await type('Arrachera', '10')
    expect(screen.getByText('Tienes 1 cambio sin guardar.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mostrar' })).not.toBeInTheDocument()
    const user = userEvent.setup()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Categoría' }), 'Frutas')
    await waitFor(() => expect(screen.queryByRole('row', { name: /Arrachera/ })).not.toBeInTheDocument())
    expect(screen.getByText('Tienes 1 cambio sin guardar.')).toBeInTheDocument()
    expect(screen.getByText('1 está oculto por los filtros actuales.')).toBeInTheDocument()
    expect(unload()).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Mostrar' }))
    await screen.findByRole('row', { name: /Arrachera/ })
    expect(location()).toBe(PAGE)
    expect(stockInput('Arrachera')).toHaveValue(10)
    expect(screen.getByText('Tienes 1 cambio sin guardar.')).toBeInTheDocument()
    expect(screen.queryByText(/oculto por los filtros/)).not.toBeInTheDocument()
  })

  it('a search that hides drafts is cleared by "Mostrar" too, and the plural is translated', async () => {
    await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    await type('Arrachera', '10')
    const user = userEvent.setup()
    await user.type(stockInput('Bistec'), '1')
    await user.type(screen.getByRole('searchbox', { name: 'Buscar por nombre' }), 'Manz')
    await waitFor(() => expect(names()).toEqual(['Manzana']))
    expect(screen.getByText('Tienes 2 cambios sin guardar.')).toBeInTheDocument()
    expect(screen.getByText('2 están ocultos por los filtros actuales.')).toBeInTheDocument()
    await act(() => i18n.changeLanguage('en'))
    expect(screen.getByText('2 of them are hidden by the current filters.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Show' }))
    await waitFor(() => expect(names()).toHaveLength(4))
    expect(screen.getByRole('searchbox', { name: 'Search by name' })).toHaveValue('')
    expect(location()).toBe(PAGE)
  })

  it('does not call a draft hidden while the list is still loading after a filter change', async () => {
    const { api } = await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    await type('Arrachera', '10')
    const release = gate()
    api.holdList.until = release.until
    const user = userEvent.setup()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Categoría' }), 'Frutas')
    await screen.findByText('Cargando inventario...')
    expect(screen.getByText('Tienes 1 cambio sin guardar.')).toBeInTheDocument()
    expect(screen.queryByText(/oculto/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mostrar' })).not.toBeInTheDocument()
    release.open()
    expect(await screen.findByText('1 está oculto por los filtros actuales.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mostrar' })).toBeInTheDocument()
  })

  it('does not call a draft hidden while a search is loading either', async () => {
    const { api } = await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    await type('Arrachera', '10')
    const release = gate()
    api.holdList.until = release.until
    await userEvent.setup().type(screen.getByRole('searchbox', { name: 'Buscar por nombre' }), 'Manz')
    await screen.findByText('Cargando inventario...')
    expect(screen.getByText('Tienes 1 cambio sin guardar.')).toBeInTheDocument()
    expect(screen.queryByText(/oculto/)).not.toBeInTheDocument()
    release.open()
    expect(await screen.findByText('1 está oculto por los filtros actuales.')).toBeInTheDocument()
  })
})

describe('banner space', () => {
  it('keeps the live region in the page before and after the banner appears, so the rows do not move', async () => {
    await open('staff', demo())
    await screen.findByRole('row', { name: /Arrachera/ })
    // The first live region on the page; each row has its own for "Guardado" after it.
    const banner = () => screen.getAllByRole('status')[0]
    const region = banner()
    expect(region).toBeEmptyDOMElement()
    expect(region).toHaveClass('min-h-9')
    const user = await type('Arrachera', '10')
    expect(banner()).toBe(region)
    expect(region).toHaveTextContent('Tienes 1 cambio sin guardar.')
    await user.type(stockInput('Arrachera'), '{Escape}')
    expect(banner()).toBe(region)
    expect(region).toBeEmptyDOMElement()
  })
})
