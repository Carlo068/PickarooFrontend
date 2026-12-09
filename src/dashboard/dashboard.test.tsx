import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import es from '../i18n/es.json'
import { allStores, sessionHandler, storeSession } from '../test/auth'
import type { Kind } from '../test/auth'
import { gateway } from '../test/fixtures'
import { inventoryGateway } from '../test/inventory'
import { ordersGateway } from '../test/orders'
import { renderApp } from '../test/render'
import { server } from '../test/server'
import { DASHBOARD_SCREENS, screenRoute } from './screens'
import { storeChoiceKey } from './storeChoice'

vi.mock('../pages/dashboard/deliveries/DeliveryMap', async () => {
  const React = await import('react')
  return { default: (props: { labels: { map: string } }) => React.createElement('div', { role: 'region', 'aria-label': props.labels.map }) }
})

beforeEach(() => storeSession())

const sidebar = () => screen.getByRole('navigation', { name: 'Menú del panel' })
const storesHandler = () => gateway.query('Stores', () => HttpResponse.json({ data: { stores: allStores } }))

async function open(path: string, kind: Kind, overrides: Record<string, unknown> = {}) {
  server.use(
    sessionHandler(kind, overrides),
    ...ordersGateway([]).handlers,
    ...inventoryGateway([]).handlers,
    gateway.query('AdminSalesReport', () => HttpResponse.json({ data: { salesReport: [] } })),
    gateway.query('AdminPackageComponentDemand', () => HttpResponse.json({ data: { packageComponentDemand: [] } })),
    gateway.query('AdminStores', () => HttpResponse.json({ data: { stores: [] } })),
    gateway.query('AdminAssignableStores', () => HttpResponse.json({ data: { stores: [] } })),
    gateway.query('PickupStore', () => HttpResponse.json({ data: { store: {
      __typename: 'Store', id: 's1', name: 'Centro', pickupConfig: {
        __typename: 'PickupConfig', enabled: true, timeZone: 'America/Chihuahua', slotMinutes: 30, capacityPerSlot: 10, leadMinutes: 60,
        hours: [{ __typename: 'PickupHours', dayOfWeek: 1, open: '08:00', close: '20:00' }],
      },
    } } })),
    gateway.query('StorePaymentAccount', () => HttpResponse.json({ data: { storePaymentAccount: {
      __typename: 'StorePaymentAccount', storeId: 's1', connected: false, transfersStatus: null, payoutsStatus: null, requirementsDue: false, cardPaymentsEnabled: false, syncedAt: null,
    } } })),
    gateway.query('AdminUsers', () => HttpResponse.json({ data: { users: [] } })),
    gateway.query('StoreApplications', () => HttpResponse.json({ data: { storeApplications: { __typename: 'StoreApplicationPage', total: 0, items: [] } } })),
    gateway.query('StoreStaff', () => HttpResponse.json({ data: { storeStaff: [] } })),
    gateway.query('AdminRoles', () => HttpResponse.json({ data: { roles: [] } })),
    gateway.query('AdminAuditSummary', () => HttpResponse.json({ data: { auditSummary: [{ __typename: 'AuditCount', category: 'ADMIN', type: 'ROLE_UPDATED', total: 2, failures: 0 }] } })),
    gateway.query('AdminAuditEvents', () => HttpResponse.json({ data: { auditEvents: [{ __typename: 'AuditEvent', id: 'ev1', type: 'ROLE_UPDATED', category: 'ADMIN', actorId: 'user-1', actorRole: 'ADMIN', targetType: 'User', targetId: 'user-2', success: true, reason: null, occurredAt: '2026-12-05T12:00:00.000Z' }] } })),
    gateway.query('AdminAuditByActor', ({ variables }) => HttpResponse.json({ data: { auditByActor: [{ __typename: 'AuditEvent', id: 'ev2', type: 'LOGIN_SUCCESS', category: 'SECURITY', actorId: variables.actorId, actorRole: 'ADMIN', targetType: null, targetId: null, success: true, reason: null, occurredAt: '2026-12-05T11:00:00.000Z' }] } })),
    gateway.query('AdminAuditByTarget', () => HttpResponse.json({ data: { auditByTarget: [] } })),
    gateway.query('DeliveryMapOrders', () => HttpResponse.json({ data: { orders: [{ __typename: 'Order', id: 'del1', number: 'PK-1042', mode: 'DELIVERY', status: 'IN_DELIVERY', store: { __typename: 'Store', id: 's1', name: 'Centro' }, driver: { __typename: 'OrderDriver', id: 'd1', name: 'Luis' }, driverLocation: { __typename: 'DriverLocation', lat: 28.6353, lng: -106.0889, updatedAt: '2026-12-05T12:00:00.000Z', ageSeconds: 12 } }] } })),
  )
  const result = renderApp(path)
  await screen.findByRole('navigation', { name: 'Menú del panel' })
  return result
}

const linkNames = (nav: HTMLElement) => within(nav).queryAllByRole('link').map((link) => link.querySelector('span')?.textContent ?? link.textContent)
const headingNames = (nav: HTMLElement) => within(nav).queryAllByRole('heading').map((h) => h.textContent)

describe('sidebar', () => {
  it('shows every group and item for ADMIN, never the storefront group', async () => {
    await open('/app', 'admin')
    expect(headingNames(sidebar())).toEqual(['Sucursal', 'Reparto', 'Administración'])
    expect(linkNames(sidebar())).toEqual([
      'Pedidos de sucursal', 'Inventario', 'Mi personal', 'Configuración de pickup', 'Pagos', 'Entregas', 'Productos', 'Reportes', 'Sucursales', 'Usuarios', 'Auditoría', 'Solicitudes de tiendas',
    ])
    expect(within(sidebar()).queryByText('Tienda')).not.toBeInTheDocument()
    expect(within(sidebar()).queryByRole('link', { name: 'Catálogo' })).not.toBeInTheDocument()
    expect(within(sidebar()).getByRole('link', { name: 'Reportes' })).toHaveAttribute('href', '/app/admin/reportes')
    expect(within(sidebar()).getByRole('link', { name: 'Usuarios' })).toHaveAttribute('href', '/app/admin/usuarios')
    expect(within(sidebar()).getByRole('link', { name: 'Entregas' })).toHaveAttribute('href', '/app/reparto/entregas')
  })

  it('shows only the branch group for STAFF', async () => {
    await open('/app', 'staff')
    expect(headingNames(sidebar())).toEqual(['Sucursal'])
    expect(linkNames(sidebar())).toEqual(['Pedidos de sucursal', 'Inventario'])
  })

  it('shows only the delivery group for DELIVERY', async () => {
    await open('/app', 'delivery')
    expect(headingNames(sidebar())).toEqual(['Reparto'])
    expect(linkNames(sidebar())).toEqual(['Entregas'])
  })

  it('sorts groups and items by their order', async () => {
    const menu = [
      { __typename: 'MenuItem', id: 'sucursal', title: 'Sucursal', order: 2, path: null, children: [
        { __typename: 'MenuItem', id: 'inventario', title: 'Inventario', order: 2, path: '/sucursal/inventario', children: [] },
        { __typename: 'MenuItem', id: 'pedidos-sucursal', title: 'Pedidos', order: 1, path: '/sucursal/pedidos', children: [] },
      ] },
      { __typename: 'MenuItem', id: 'reparto', title: 'Reparto', order: 1, path: null, children: [
        { __typename: 'MenuItem', id: 'entregas', title: 'Entregas', order: 1, path: '/reparto/entregas', children: [] },
      ] },
    ]
    server.use(gateway.query('Session', () => HttpResponse.json({ data: {
      me: { __typename: 'User', id: 'u9', name: 'Zed', email: 'z@pickaroo.test', role: 'STAFF' },
      myAccess: { __typename: 'Access', userId: 'u9', role: 'STAFF', permissions: ['orders:prepare'], stores: [], degraded: false },
      myMenu: menu,
    } })))
    renderApp('/app')
    await screen.findByRole('navigation', { name: 'Menú del panel' })
    expect(headingNames(sidebar())).toEqual(['Reparto', 'Sucursal'])
    expect(linkNames(sidebar())).toEqual(['Entregas', 'Pedidos de sucursal', 'Inventario'])
  })

  it('marks only the active route with aria-current="page"', async () => {
    await open('/app/sucursal/inventario', 'staff')
    const nav = sidebar()
    expect(within(nav).getByRole('link', { name: 'Inventario' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Pedidos de sucursal' })).not.toHaveAttribute('aria-current')
  })
})

describe('admin audit', () => {
  it('shows daily counts and drills into an actor history', async () => {
    const user = userEvent.setup()
    await open('/app/admin/auditoria', 'admin')
    expect(await screen.findByRole('heading', { name: 'Auditoría' })).toBeInTheDocument()
    expect(await screen.findByText('2')).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Actividad de user-1' }))
    expect(await screen.findByRole('heading', { name: 'Historial relacionado' })).toBeInTheDocument()
    expect(await screen.findByText('Eventos de la persona user-1')).toBeInTheDocument()
    expect(screen.getByText('login success')).toBeInTheDocument()
  })
})

describe('delivery map', () => {
  it('shows in-delivery orders, recent locations and the accessible map region', async () => {
    await open('/app/reparto/entregas', 'delivery')
    expect(await screen.findByRole('heading', { name: 'Entregas en curso' })).toBeInTheDocument()
    expect(await screen.findByText(/PK-1042/)).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Mapa de entregas' })).toBeInTheDocument()
    expect(screen.getByText('Ubicaciones recientes')).toBeInTheDocument()
    expect(screen.getByText('Luis')).toBeInTheDocument()
  })
})

describe('drawer', () => {
  const menuButton = () => screen.getByRole('button', { name: 'Abrir menú' })
  const drawer = () => screen.getByRole('dialog', { name: 'Menú del panel' })

  it('starts closed with the right attributes', async () => {
    await open('/app', 'staff')
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false')
    expect(menuButton()).toHaveAttribute('aria-controls', 'dashboard-drawer')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(document.getElementById('dashboard-drawer')).toHaveAttribute('hidden')
  })

  it('opens with the button, moves focus inside, and closes with the button giving focus back', async () => {
    const user = userEvent.setup()
    await open('/app', 'staff')
    await user.click(menuButton())
    expect(menuButton()).toHaveAttribute('aria-expanded', 'true')
    expect(drawer()).toHaveAttribute('aria-modal', 'true')
    expect(drawer()).toContainElement(document.activeElement as HTMLElement)
    expect(within(drawer()).getByRole('link', { name: 'Inventario' })).toBeInTheDocument()

    await user.click(within(drawer()).getByRole('button', { name: 'Cerrar menú' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false')
    expect(menuButton()).toHaveFocus()
  })

  it('closes with Escape and returns focus to the button', async () => {
    const user = userEvent.setup()
    await open('/app', 'staff')
    await user.click(menuButton())
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(menuButton()).toHaveFocus()
  })

  it('closes when a link is clicked, and navigates', async () => {
    const user = userEvent.setup()
    await open('/app', 'staff')
    await user.click(menuButton())
    await user.click(within(drawer()).getByRole('link', { name: 'Inventario' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/app\/sucursal\/inventario$/)
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false')
  })

  it('keeps Tab inside the open drawer', async () => {
    const user = userEvent.setup()
    await open('/app', 'staff')
    await user.click(menuButton())
    // Close button, then two links: the fourth Tab wraps to the close button.
    for (let i = 0; i < 3; i++) await user.tab()
    expect(drawer()).toContainElement(document.activeElement as HTMLElement)
    expect(within(drawer()).getByRole('button', { name: 'Cerrar menú' })).toHaveFocus()
  })
})

describe('guarded routes', () => {
  const cases: [string, string, Kind, Kind][] = [
    ['pedidos-sucursal', 'orders:prepare', 'staff', 'delivery'],
    ['inventario', 'stock:manage', 'staff', 'delivery'],
    ['entregas', 'orders:deliver', 'delivery', 'staff'],
    ['productos', 'catalog:manage', 'admin', 'staff'],
    ['reportes', 'reports:view', 'admin', 'staff'],
    ['sucursales', 'stores:manage', 'admin', 'staff'],
    ['usuarios', 'users:manage', 'admin', 'staff'],
    ['auditoria', 'audit:view', 'admin', 'staff'],
    ['solicitudes-tiendas', 'store_applications:review', 'admin', 'staff'],
    ['personal', 'staff:manage', 'admin', 'staff'],
    ['sucursales-owner', 'staff:manage', 'owner', 'staff'],
    ['pagos', 'staff:manage', 'owner', 'staff'],
  ]

  it('covers every screen of the shared list', () => {
    expect(cases.map(([id]) => id).sort()).toEqual(DASHBOARD_SCREENS.map((s) => s.id).sort())
  })

  it.each(cases)('%s: allowed with the permission, denied without it', async (screenId, _permission, allowed, denied) => {
    const target = DASHBOARD_SCREENS.find((s) => s.id === screenId)!
    const title = es.menu[target.id as keyof typeof es.menu]

    if (target.id === 'personal') window.localStorage.setItem(storeChoiceKey('u4'), 's1')
    const first = await open(screenRoute(target), allowed)
    expect(await screen.findByRole('heading', { name: target.id === 'productos' ? 'Contenido de tienda' : target.id === 'usuarios' ? 'Usuarios y roles' : target.id === 'entregas' ? 'Entregas en curso' : target.id === 'sucursales-owner' ? 'Pickup por sucursal' : title })).toBeInTheDocument()
    // Implemented screens render their feature; unfinished ones keep the placeholder.
    if (target.id === 'pedidos-sucursal') expect(await screen.findByText('No hay pedidos con estos filtros.')).toBeInTheDocument()
    else if (target.id === 'inventario') expect(await screen.findByText('Esta sucursal aún no tiene productos.')).toBeInTheDocument()
    else if (target.id === 'productos') expect(within(screen.getByRole('navigation', { name: 'Administración de contenido' })).getByRole('button', { name: 'Colecciones' })).toBeInTheDocument()
    else if (target.id === 'reportes') expect(await screen.findByText('No hay demanda de componentes de paquetes en este periodo')).toBeInTheDocument()
    else if (target.id === 'sucursales') expect(await screen.findByText('Aún no hay sucursales')).toBeInTheDocument()
    else if (target.id === 'usuarios') expect(await screen.findByText('No hay cuentas en esta página')).toBeInTheDocument()
    else if (target.id === 'auditoria') expect(await screen.findByRole('heading', { name: 'Resumen del día' })).toBeInTheDocument()
    else if (target.id === 'entregas') expect(await screen.findByRole('heading', { name: 'Entregas en curso' })).toBeInTheDocument()
    else if (target.id === 'solicitudes-tiendas') expect(await screen.findByText('No hay solicitudes')).toBeInTheDocument()
    else if (target.id === 'personal') expect(within(screen.getAllByRole('main').at(-1)!).queryByText('Próximamente.')).not.toBeInTheDocument()
    else if (target.id === 'sucursales-owner') expect(await screen.findByRole('heading', { name: 'Horarios y capacidad' })).toBeInTheDocument()
    else if (target.id === 'pagos') expect(await screen.findByText('Esta sucursal aún no tiene cuenta de pagos.')).toBeInTheDocument()
    else {
      const main = screen.getAllByRole('main').at(-1)!
      expect(within(main).getByText('Próximamente.')).toBeInTheDocument()
      expect(within(main).getByText('Esta sección todavía no está disponible.')).toBeInTheDocument()
      expect(within(main).getByRole('link', { name: 'Volver al panel' })).toHaveAttribute('href', '/app')
    }
    first.unmount()

    await open(screenRoute(target), denied)
    expect(await screen.findByText('No tienes permiso para ver esta página')).toBeInTheDocument()
    expect(within(screen.getByRole('main')).queryByText('Próximamente.')).not.toBeInTheDocument()
  })

  it('keeps showing not-found under /app for unknown paths', async () => {
    server.use(sessionHandler('admin'))
    renderApp('/app/admin/desconocido')
    expect(await screen.findByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
  })
})

describe('dashboard home', () => {
  it.each<[Kind, string[]]>([
    ['staff', ['Pedidos de sucursal', 'Inventario']],
    ['delivery', ['Entregas']],
    ['admin', ['Pedidos de sucursal', 'Inventario', 'Mi personal', 'Configuración de pickup', 'Pagos', 'Entregas', 'Productos', 'Reportes', 'Sucursales', 'Usuarios', 'Auditoría', 'Solicitudes de tiendas']],
  ])('shows a card per allowed screen for %s', async (kind, titles) => {
    await open('/app', kind)
    const cards = within(screen.getByRole('main')).getAllByRole('link')
    expect(cards.map((card) => card.querySelector('span')?.textContent)).toEqual(titles)
    cards.forEach((card, index) => {
      const ready = ['Pedidos de sucursal', 'Inventario', 'Mi personal', 'Configuración de pickup', 'Pagos', 'Productos', 'Reportes', 'Sucursales', 'Usuarios', 'Auditoría', 'Solicitudes de tiendas', 'Entregas'].includes(titles[index])
      if (ready) expect(card).not.toHaveTextContent('Próximamente.')
      else expect(card).toHaveTextContent('Próximamente.')
      expect(card).toHaveTextContent(ready ? 'Abrir' : 'Ver estado')
    })
    // Same screens as the sidebar.
    expect(linkNames(sidebar())).toEqual(titles)
  })

  it('greets the user, describes each card and links to its route', async () => {
    await open('/app', 'delivery')
    expect(screen.getByRole('heading', { name: 'Panel de Dani Ruiz' })).toBeInTheDocument()
    const card = within(screen.getByRole('main')).getByRole('link', { name: /Entregas/ })
    expect(card).toHaveAttribute('href', '/app/reparto/entregas')
    expect(card).toHaveTextContent('Revisa y completa tus entregas a domicilio.')
  })

  it('shows an empty note for a session without permissions', async () => {
    await open('/app', 'staff', { permissions: [], degraded: true })
    expect(screen.getByText('Todavía no tienes secciones disponibles.')).toBeInTheDocument()
  })
})

describe('store selector', () => {
  const selector = () => screen.getByRole('combobox', { name: 'Sucursal' })
  const stores = [
    { __typename: 'Store', id: 's1', name: 'Centro' },
    { __typename: 'Store', id: 's2', name: 'Norte' },
  ]

  it('shows the name without a dropdown for a single store', async () => {
    await open('/app', 'staff')
    expect(screen.getByText('Centro')).toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it('shows nothing without stores and without the all-stores scope', async () => {
    await open('/app', 'staff', { stores: [] })
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.queryByTitle('Sucursal')).not.toBeInTheDocument()
  })

  it('offers several stores and selects the first by default', async () => {
    await open('/app', 'staff', { stores })
    expect(within(selector()).getAllByRole('option').map((o) => o.textContent)).toEqual(['Centro', 'Norte'])
    expect(selector()).toHaveValue('s1')
  })

  it('offers "All stores" first, with the full store list, for the all-stores scope', async () => {
    server.use(storesHandler())
    await open('/app', 'admin')
    await waitFor(() => expect(within(selector()).getAllByRole('option')).toHaveLength(4))
    expect(within(selector()).getAllByRole('option').map((o) => o.textContent)).toEqual(['Todas las sucursales', 'Centro', 'Norte', 'Sur'])
    expect(selector()).toHaveValue('__all__')
  })

  it('remembers the choice per user and restores it on reload', async () => {
    const user = userEvent.setup()
    const first = await open('/app', 'staff', { stores })
    await user.selectOptions(selector(), 'Norte')
    expect(window.localStorage.getItem(storeChoiceKey('u1'))).toBe('s2')
    first.unmount()

    await open('/app', 'staff', { stores })
    expect(selector()).toHaveValue('s2')
  })

  it('keeps the choices of different users apart', async () => {
    window.localStorage.setItem(storeChoiceKey('u1'), 's2')
    server.use(storesHandler())
    await open('/app', 'admin')
    await waitFor(() => expect(within(selector()).getAllByRole('option')).toHaveLength(4))
    expect(selector()).toHaveValue('__all__')
    const user = userEvent.setup()
    await user.selectOptions(selector(), 'Sur')
    expect(window.localStorage.getItem(storeChoiceKey('u4'))).toBe('s3')
    expect(window.localStorage.getItem(storeChoiceKey('u1'))).toBe('s2')
  })

  it('falls back to the first option when the remembered store is gone', async () => {
    window.localStorage.setItem(storeChoiceKey('u1'), 'borrada')
    await open('/app', 'staff', { stores })
    expect(selector()).toHaveValue('s1')
  })
})
