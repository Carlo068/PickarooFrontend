import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse, delay } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '../i18n'
import { customerAccess, customerUser, errorResponse, menus, sessionHandler, storeSession } from '../test/auth'
import { catalogHandlers, gateway, products } from '../test/fixtures'
import { renderApp } from '../test/render'
import { server } from '../test/server'
import { clearCartDraft, readCartDraft, writeCartDraft } from './draft'

const RECHECK = 'Revalidar precio y disponibilidad'
const DRAFT = { mode: 'DELIVERY', addressId: 'a2', payment: 'CARD' } as const

const address = (id: string, label: string) => ({ __typename: 'Address', id, label, street: `Calle ${label}`, city: 'Chihuahua', state: null, zipCode: null, isDefault: false })

function cartIn(mode: string | undefined) {
  return {
    __typename: 'Cart', itemCount: 1, quoteError: null, unavailable: [],
    store: { ...products[0].store, deliveryFee: 30, freeDeliveryThreshold: null, acceptsCardPayments: true },
    items: [{ __typename: 'CartLine', quantity: 1, available: true, product: products[0], package: null }],
    quote: { __typename: 'OrderQuote', quoteId: 'quote-1', mode: mode ?? 'PICKUP', subtotal: 90, deliveryFee: 0, total: 90 },
  }
}

/** The cart and the saved addresses; `checkouts` collects the input of every order sent. */
function mockCart(addresses: ReturnType<typeof address>[] = [], defaultAddress: ReturnType<typeof address> | null = null) {
  const checkouts: Record<string, unknown>[] = []
  server.use(...catalogHandlers, sessionHandler('customer'),
    gateway.query('ShopperCart', ({ variables }) => HttpResponse.json({ data: { cart: cartIn(variables.mode) } })),
    gateway.query('ReviewShopperCart', ({ variables }) => HttpResponse.json({ data: { cart: cartIn(variables.mode) } })),
    gateway.query('ShopperAddresses', () => HttpResponse.json({ data: { me: { __typename: 'User', id: 'u2', addresses, defaultAddress } } })),
    gateway.mutation('SubmitShopperCheckout', async ({ variables }) => {
      checkouts.push(variables.input as Record<string, unknown>)
      await delay(20)
      return HttpResponse.json({ data: { checkoutCart: {
        __typename: 'Order', id: 'o1', number: 'PK-1', mode: 'DELIVERY', status: 'PENDING', total: 90, deliveryFee: 0,
        paymentMethod: 'CASH', paymentStatus: 'NOT_REQUIRED', checkoutUrl: null,
      } } })
    }),
  )
  return checkouts
}

const delivery = () => screen.findByRole('radio', { name: 'Entrega a domicilio' })

/** Picks delivery and gets a quote for it, so the confirm button is there. */
async function quoteDelivery(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await delivery())
  await user.click(screen.getByRole('button', { name: RECHECK }))
  return screen.findByRole('button', { name: 'Confirmar pedido' })
}

beforeEach(() => storeSession())

describe('route', () => {
  it('sends a guest to sign in and back to the cart', async () => {
    window.localStorage.clear()
    server.use(...catalogHandlers)
    const view = renderApp('/carrito')
    await waitFor(() => expect(view.router.state.location.pathname + view.router.state.location.search).toBe('/login?next=%2Fcarrito'))
    view.unmount()
    renderApp('/')
    expect(await screen.findByRole('link', { name: /Carrito/ })).toHaveAttribute('href', '/login?next=%2Fcarrito')
  })

  it('redirects the old /#carrito link, names the page and keeps the links of the header working', async () => {
    mockCart()
    const user = userEvent.setup()
    const { router } = renderApp('/?store=s1#carrito')
    expect(await screen.findByRole('heading', { level: 1, name: 'Carrito' })).toBeVisible()
    expect(router.state.location.pathname).toBe('/carrito')
    expect(router.state.location.hash).toBe('')
    await waitFor(() => expect(document.title).toBe('Pickaroo | Carrito'))
    const nav = screen.getByRole('navigation', { name: 'Navegación de tienda' })
    expect(within(nav).getByRole('link', { name: 'Favoritos' })).toHaveAttribute('href', '/?store=s1#favoritos')
    expect(within(nav).getByRole('link', { name: 'Inicio' })).not.toHaveAttribute('aria-current')

    await user.type(screen.getByRole('textbox', { name: 'Buscar productos' }), 'manzanas{Enter}')
    expect(await screen.findByRole('button', { name: 'Agregar Manzanas Rojas al carrito' })).toBeVisible()
    expect(router.state.location).toMatchObject({ pathname: '/', search: '?store=s1&q=manzanas', hash: '#catalogo' })
  })
})

describe('loading', () => {
  it('shows a skeleton while the cart loads for the first time', async () => {
    mockCart()
    server.use(gateway.query('ShopperCart', async () => {
      await delay(400)
      return HttpResponse.json({ data: { cart: cartIn('PICKUP') } })
    }))
    renderApp('/carrito')
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Carrito' })).toBeVisible())
    expect(screen.queryByTestId('cart-skeleton')).not.toBeInTheDocument()
    expect(await screen.findByTestId('cart-skeleton')).toBeInTheDocument()
    expect(screen.getByText('Cargando tu carrito…')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Tus productos' })).toBeVisible()
    expect(screen.queryByTestId('cart-skeleton')).not.toBeInTheDocument()
  })

  it('shows the error with Retry, and no skeleton, when the first load fails', async () => {
    mockCart()
    server.use(gateway.query('ShopperCart', () => HttpResponse.error(), { once: true }))
    const user = userEvent.setup()
    renderApp('/carrito')
    expect(await screen.findByRole('alert')).toBeVisible()
    expect(screen.queryByTestId('cart-skeleton')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('heading', { name: 'Tus productos' })).toBeVisible()
  })
})

describe('delivery address', () => {
  it('uses the first address when the account has no default one', async () => {
    const checkouts = mockCart([address('a1', 'Casa'), address('a2', 'Trabajo')])
    const user = userEvent.setup()
    renderApp('/carrito')
    const confirm = await quoteDelivery(user)
    expect(await screen.findByRole('combobox', { name: 'Domicilio de entrega' })).toHaveValue('a1')
    await user.click(confirm)
    expect(await screen.findByText(/Pedido PK-1 confirmado/)).toBeVisible()
    expect(checkouts).toHaveLength(1)
    expect(checkouts[0]).toMatchObject({ mode: 'DELIVERY', addressId: 'a1' })
  })

  it('falls back when the chosen address no longer exists', async () => {
    const work = address('a3', 'Trabajo')
    const checkouts = mockCart([address('a1', 'Casa'), work], work)
    writeCartDraft('u2', { mode: 'DELIVERY', addressId: 'gone', payment: 'CASH' })
    const user = userEvent.setup()
    renderApp('/carrito')
    expect(await screen.findByRole('combobox', { name: 'Domicilio de entrega' })).toHaveValue('a3')
    await user.click(screen.getByRole('button', { name: RECHECK }))
    await user.click(await screen.findByRole('button', { name: 'Confirmar pedido' }))
    await waitFor(() => expect(checkouts[0]).toMatchObject({ addressId: 'a3' }))
  })

  it('says what is missing and moves the focus there instead of sending the order', async () => {
    const checkouts = mockCart([])
    const user = userEvent.setup()
    renderApp('/carrito')
    const confirm = await quoteDelivery(user)
    const manage = await screen.findByRole('link', { name: 'Administrar direcciones' })
    const missing = /Falta tu domicilio de entrega/
    expect(screen.queryByText(missing)).not.toBeInTheDocument()
    expect(confirm).toBeEnabled()

    await user.click(confirm)
    expect(screen.getByText(missing)).toBeVisible()
    expect(manage).toHaveFocus()
    expect(manage).toHaveAccessibleDescription(missing)
    expect(checkouts).toHaveLength(0)

    await user.click(screen.getByRole('radio', { name: 'Recoger en sucursal' }))
    expect(screen.queryByText(missing)).not.toBeInTheDocument()
    await user.click(await delivery())
    expect(screen.queryByText(missing)).not.toBeInTheDocument()
  })

  it('moves the focus to Retry when the addresses did not load', async () => {
    const checkouts = mockCart()
    server.use(gateway.query('ShopperAddresses', () => errorResponse('SERVICE_UNAVAILABLE'), { once: true }))
    const user = userEvent.setup()
    renderApp('/carrito')
    const confirm = await quoteDelivery(user)
    await user.click(confirm)
    expect(screen.getByText(/No pudimos cargar tus domicilios/)).toBeVisible()
    const retry = screen.getByRole('button', { name: 'Reintentar' })
    expect(retry).toHaveFocus()
    expect(checkouts).toHaveLength(0)
    await user.click(retry)
    expect(await screen.findByRole('link', { name: 'Administrar direcciones' })).toBeVisible()
    expect(screen.queryByText(/No pudimos cargar tus domicilios/)).not.toBeInTheDocument()
  })
})

it('sends one order for a double click', async () => {
  const checkouts = mockCart([address('a1', 'Casa')])
  const user = userEvent.setup()
  renderApp('/carrito')
  const confirm = await quoteDelivery(user)
  await screen.findByRole('combobox', { name: 'Domicilio de entrega' })
  await user.dblClick(confirm)
  expect(await screen.findByText(/Pedido PK-1 confirmado/)).toBeVisible()
  expect(checkouts).toHaveLength(1)
})

describe('checkout draft', () => {
  const cards = [address('a1', 'Casa'), address('a2', 'Trabajo')]

  it('restores the choices of the shopper after a reload, with a new quote to ask for', async () => {
    mockCart(cards)
    const user = userEvent.setup()
    const view = renderApp('/carrito')
    await user.click(await delivery())
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Domicilio de entrega' }), 'a2')
    await user.click(screen.getByRole('radio', { name: /Tarjeta/ }))
    expect(JSON.parse(window.sessionStorage.getItem('pickaroo.cartDraft')!)).toEqual({ userId: 'u2', ...DRAFT })
    view.unmount()

    // The first quote of the new page is for pickup, so it has to be checked again, as when delivery is picked.
    renderApp('/carrito')
    expect(await delivery()).toBeChecked()
    expect(await screen.findByRole('combobox', { name: 'Domicilio de entrega' })).toHaveValue('a2')
    expect(screen.getByRole('radio', { name: /Tarjeta/ })).toBeChecked()
    expect(screen.getByText(/Revalida precio y disponibilidad para consultar el costo/)).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Pagar con tarjeta' })).not.toBeInTheDocument()
  })

  it('never leaks to another user, and that user clears it', async () => {
    mockCart(cards)
    writeCartDraft('u2', DRAFT)
    server.use(gateway.query('Session', () => HttpResponse.json({ data: { me: { ...customerUser, id: 'u9' }, myAccess: { ...customerAccess, userId: 'u9' }, myMenu: menus.customer } })))
    renderApp('/carrito')
    expect(await screen.findByRole('radio', { name: 'Recoger en sucursal' })).toBeChecked()
    expect(screen.getByRole('radio', { name: /Efectivo/ })).toBeChecked()
    expect(window.sessionStorage.getItem('pickaroo.cartDraft')).toBeNull()
  })

  it('is cleared by a cash order and by signing out', async () => {
    const checkouts = mockCart(cards)
    const user = userEvent.setup()
    const view = renderApp('/carrito')
    const confirm = await quoteDelivery(user)
    await screen.findByRole('combobox', { name: 'Domicilio de entrega' })
    expect(readCartDraft('u2')).toBeDefined()
    await user.click(confirm)
    expect(await screen.findByText(/Pedido PK-1 confirmado/)).toBeVisible()
    expect(checkouts).toHaveLength(1)
    expect(readCartDraft('u2')).toBeUndefined()
    view.unmount()

    writeCartDraft('u2', DRAFT)
    server.use(gateway.mutation('Logout', () => HttpResponse.json({ data: { logout: true } })))
    renderApp('/cuenta')
    await user.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))
    await waitFor(() => expect(readCartDraft('u2')).toBeUndefined())
  })

  it('ignores what is not a valid draft', () => {
    for (const saved of ['{', 'null', '[]', JSON.stringify({ userId: 'u2', mode: 'DRONE', addressId: 'a1', payment: 'CASH' }), JSON.stringify({ userId: 'u2', mode: 'PICKUP', addressId: 4, payment: 'CASH' })]) {
      window.sessionStorage.setItem('pickaroo.cartDraft', saved)
      expect(readCartDraft('u2')).toBeUndefined()
    }
    clearCartDraft()
    expect(window.sessionStorage.getItem('pickaroo.cartDraft')).toBeNull()
  })
})

describe('checkout errors', () => {
  it('offers the technical details of an unexplained error, without showing them', async () => {
    mockCart()
    server.use(gateway.mutation('SubmitShopperCheckout', () => errorResponse('SOMETHING_NEW', { token: 'secret' })))
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
    renderApp('/carrito')
    await user.click(await screen.findByRole('button', { name: RECHECK }))
    await user.click(await screen.findByRole('button', { name: 'Confirmar pedido' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/^No pudimos confirmar el pedido\. Puedes reintentar de forma segura\.$/)
    await user.click(screen.getByRole('button', { name: 'Copiar detalles del error' }))
    expect(await screen.findByText('Detalles del error copiados.')).toBeVisible()
    expect(writeText.mock.calls[0][0]).toMatch(/^code: SOMETHING_NEW\noperation: SubmitShopperCheckout\ntime: \d{4}-[\dT:.-]+Z$/)
  })

  it('keeps the text of a server fault and offers its details', async () => {
    mockCart()
    server.use(gateway.mutation('SubmitShopperCheckout', () => errorResponse('INTERNAL_SERVER_ERROR')))
    const user = userEvent.setup()
    renderApp('/carrito')
    await user.click(await screen.findByRole('button', { name: RECHECK }))
    await user.click(await screen.findByRole('button', { name: 'Confirmar pedido' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(i18n.t('errors.INTERNAL_SERVER_ERROR'))
    expect(screen.getByRole('button', { name: 'Copiar detalles del error' })).toBeVisible()
  })

  it('shows the text of a known error on its own', async () => {
    mockCart()
    server.use(gateway.mutation('SubmitShopperCheckout', () => errorResponse('RATE_LIMITED')))
    const user = userEvent.setup()
    renderApp('/carrito')
    await user.click(await screen.findByRole('button', { name: RECHECK }))
    await user.click(await screen.findByRole('button', { name: 'Confirmar pedido' }))
    expect(await screen.findByRole('alert')).not.toHaveTextContent(/No pudimos confirmar/)
    expect(screen.queryByRole('button', { name: 'Copiar detalles del error' })).not.toBeInTheDocument()
  })
})

describe('store switch dialog', () => {
  it('starts on the safe button and cancels with Escape or a click outside, back to the Add button', async () => {
    mockCart()
    let clears = 0
    server.use(gateway.mutation('StartNewStoreCart', () => { clears += 1; return HttpResponse.json({ data: { clearCart: true } }) }))
    const user = userEvent.setup()
    renderApp('/')
    await screen.findByRole('link', { name: 'Carrito (1)' })
    const add = await screen.findByRole('button', { name: 'Agregar Leche Entera al carrito' })

    await user.click(add)
    let dialog = await screen.findByRole('dialog', { name: '¿Vaciar tu carrito de Centro?' })
    expect(dialog).toHaveAccessibleDescription(/Norte/)
    expect(within(dialog).getByRole('button', { name: 'Volver a mi sucursal' })).toHaveFocus()
    expect(within(dialog).getByRole('button', { name: 'Vaciar carrito de Centro' })).toHaveClass('btn-danger')
    // Escape: the browser turns it into a `cancel` event of the modal dialog.
    fireEvent(dialog, new Event('cancel', { cancelable: true }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(add).toHaveFocus()

    await user.click(add)
    dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByText(/Se quitarán tus productos/))
    expect(dialog).toBeInTheDocument()
    fireEvent.click(dialog)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(add).toHaveFocus()
    expect(clears).toBe(0)
  })
})

it('reports a product that could not be added on the storefront', async () => {
  mockCart()
  server.use(gateway.mutation('AddCartProduct', () => errorResponse('INSUFFICIENT_STOCK', { name: 'Manzanas Rojas', requested: 2, available: 1 })))
  const user = userEvent.setup()
  renderApp('/')
  await screen.findByRole('link', { name: 'Carrito (1)' })
  await user.click(await screen.findByRole('button', { name: 'Agregar Manzanas Rojas al carrito' }))
  expect(await screen.findByText(/No alcanza el stock de Manzanas Rojas/)).toBeVisible()
  expect(screen.queryByRole('link', { name: 'Ver carrito' })).not.toBeInTheDocument()
})
