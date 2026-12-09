import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { storeChoiceKey } from '../../../dashboard/storeChoice'
import { redirectToExternal } from '../../../payments/redirect'
import { allStores, errorResponse, sessionHandler, storeSession } from '../../../test/auth'
import { gateway } from '../../../test/fixtures'
import { renderApp } from '../../../test/render'
import { server } from '../../../test/server'

// Stripe's Connect.js loads a script from js.stripe.com: tests replace both libraries with stand-ins.
type Options = { publishableKey: string; locale: string; fetchClientSecret: () => Promise<string> }
vi.mock('@stripe/connect-js/pure', () => ({ loadConnectAndInitialize: vi.fn((options: Options) => ({ options, logout: async () => undefined })) }))
vi.mock('@stripe/react-connect-js', async () => {
  const React = await import('react')
  return {
    ConnectComponentsProvider: ({ connectInstance, children }: { connectInstance: { options: Options }; children: React.ReactNode }) =>
      React.createElement('div', { 'data-testid': 'connect', 'data-key': connectInstance.options.publishableKey, 'data-locale': connectInstance.options.locale }, children),
    ConnectNotificationBanner: () => React.createElement('div', null, 'Banner de Stripe'),
    ConnectAccountOnboarding: ({ onExit }: { onExit: () => void }) => React.createElement('button', { type: 'button', onClick: onExit }, 'Salir de Stripe'),
  }
})
vi.mock('../../../payments/redirect', async (original) => ({ ...(await original<typeof import('../../../payments/redirect')>()), redirectToExternal: vi.fn() }))

beforeEach(() => {
  storeSession()
  vi.mocked(redirectToExternal).mockClear()
})

const account = (overrides: Record<string, unknown> = {}) => ({
  __typename: 'StorePaymentAccount', storeId: 's1', connected: false, transfersStatus: null, payoutsStatus: null, requirementsDue: false, cardPaymentsEnabled: false, syncedAt: null,
  ...overrides,
})
const ACTIVE = { connected: true, transfersStatus: 'ACTIVE', payoutsStatus: 'ACTIVE', cardPaymentsEnabled: true, syncedAt: '2026-12-09T15:00:00.000Z' }
const accountQuery = (value: ReturnType<typeof account>) => gateway.query('StorePaymentAccount', () => HttpResponse.json({ data: { storePaymentAccount: value } }))

describe('owner', () => {
  it('starts the embedded onboarding, asks Stripe for a new secret when it expires, and rereads the status on exit', async () => {
    const user = userEvent.setup()
    const secrets = ['cs_first', 'cs_second']
    const started: unknown[] = []
    const refreshed: unknown[] = []
    server.use(
      sessionHandler('owner'),
      accountQuery(account()),
      gateway.mutation('CreateStorePaymentOnboardingSession', ({ variables }) => {
        started.push(variables)
        return HttpResponse.json({ data: { createStorePaymentOnboardingSession: { __typename: 'StorePaymentOnboardingSession', clientSecret: secrets.shift(), publishableKey: 'pk_test_1', expiresAt: '2026-12-09T16:00:00.000Z' } } })
      }),
      gateway.mutation('RefreshStorePaymentAccount', ({ variables }) => {
        refreshed.push(variables)
        return HttpResponse.json({ data: { refreshStorePaymentAccount: account({ ...ACTIVE }) } })
      }),
    )
    const { client } = renderApp('/app/sucursal/pagos')

    expect(await screen.findByText('Esta sucursal aún no tiene cuenta de pagos.')).toBeVisible()
    expect(screen.getByText('Aún sin revisar')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Abrir panel de Stripe' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Configurar pagos' }))

    const connect = await screen.findByTestId('connect')
    expect(connect).toHaveAttribute('data-key', 'pk_test_1')
    expect(connect).toHaveAttribute('data-locale', 'es-MX')
    expect(started).toEqual([{ storeId: 's1' }])
    expect(screen.getByText('Banner de Stripe')).toBeVisible()
    const { loadConnectAndInitialize } = await import('@stripe/connect-js/pure')
    const { fetchClientSecret } = vi.mocked(loadConnectAndInitialize).mock.calls.at(-1)![0] as unknown as Options
    expect(await fetchClientSecret()).toBe('cs_first')
    expect(started).toHaveLength(1)
    expect(await fetchClientSecret()).toBe('cs_second')
    expect(started).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'Salir de Stripe' }))
    expect(await screen.findByText('Configuración cerrada. Revisamos el estado de la cuenta.')).toBeVisible()
    expect(refreshed).toEqual([{ storeId: 's1' }])
    expect(screen.queryByTestId('connect')).not.toBeInTheDocument()
    expect(screen.getByText('Activos: los clientes pueden pagar con tarjeta')).toBeVisible()
    expect(screen.getAllByText('Activo')).toHaveLength(2)
    // Sensitive: neither the account nor the secrets are kept in the Apollo cache.
    expect(JSON.stringify(client.cache.extract())).not.toMatch(/cs_first|cs_second|storePaymentAccount|createStorePayment/)
  })

  it('asks to continue the setup when Stripe needs more information, and opens the Express dashboard', async () => {
    const user = userEvent.setup()
    server.use(
      sessionHandler('owner'),
      accountQuery(account({ ...ACTIVE, transfersStatus: 'RESTRICTED', requirementsDue: true, cardPaymentsEnabled: false })),
      gateway.mutation('CreateStorePaymentDashboardLink', () => HttpResponse.json({ data: { createStorePaymentDashboardLink: { __typename: 'PaymentDashboardLink', url: 'https://connect.stripe.com/express/abc', expiresAt: '2026-12-09T15:05:00.000Z' } } })),
    )
    renderApp('/app/sucursal/pagos')

    expect(await screen.findByText(/Stripe necesita más información/)).toBeVisible()
    expect(screen.getByText('Restringido')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Continuar configuración' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Abrir panel de Stripe' }))
    await waitFor(() => expect(redirectToExternal).toHaveBeenCalledExactlyOnceWith('https://connect.stripe.com/express/abc'))
  })

  it('does not follow a dashboard link that is not https', async () => {
    const user = userEvent.setup()
    server.use(
      sessionHandler('owner'),
      accountQuery(account({ ...ACTIVE })),
      gateway.mutation('CreateStorePaymentDashboardLink', () => HttpResponse.json({ data: { createStorePaymentDashboardLink: { __typename: 'PaymentDashboardLink', url: 'http://evil.test/x', expiresAt: '2026-12-09T15:05:00.000Z' } } })),
    )
    renderApp('/app/sucursal/pagos')
    await user.click(await screen.findByRole('button', { name: 'Abrir panel de Stripe' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Abrir panel de Stripe' })).toBeEnabled())
    expect(redirectToExternal).not.toHaveBeenCalled()
  })

  it('shows translated errors by code, never the API message', async () => {
    const user = userEvent.setup()
    server.use(
      sessionHandler('owner'),
      accountQuery(account({ ...ACTIVE })),
      gateway.mutation('CreateStorePaymentDashboardLink', () => errorResponse('PAYMENT_ACCOUNT_OWNER_CHANGED')),
      gateway.mutation('RefreshStorePaymentAccount', () => errorResponse('SERVICE_UNAVAILABLE', { service: 'PAYMENTS' })),
    )
    renderApp('/app/sucursal/pagos')
    await user.click(await screen.findByRole('button', { name: 'Abrir panel de Stripe' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('La cuenta de pagos la abrió un propietario anterior y no se puede usar. Contacta a soporte.')
    await user.click(screen.getByRole('button', { name: 'Actualizar estado' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Los pagos con tarjeta no están disponibles por ahora. Intenta de nuevo en unos minutos.'))
    expect(screen.queryByText(/Mensaje interno del API/)).not.toBeInTheDocument()
  })

  it('shows the error of the status read with a retry', async () => {
    const user = userEvent.setup()
    let fail = true
    server.use(sessionHandler('owner'), gateway.query('StorePaymentAccount', () => fail ? errorResponse('FORBIDDEN', { reason: 'STORE_NOT_ASSIGNED' }) : HttpResponse.json({ data: { storePaymentAccount: account() } })))
    renderApp('/app/sucursal/pagos')
    expect(await screen.findByRole('alert')).toHaveTextContent('Esa sucursal no está asignada a tu cuenta.')
    fail = false
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('Esta sucursal aún no tiene cuenta de pagos.')).toBeVisible()
  })
})

describe('admin', () => {
  it('reads and refreshes the status of the selected store but cannot start the onboarding or open the dashboard', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem(storeChoiceKey('u4'), 's1')
    server.use(
      sessionHandler('admin'),
      gateway.query('Stores', () => HttpResponse.json({ data: { stores: allStores } })),
      accountQuery(account({ ...ACTIVE, transfersStatus: 'PENDING', cardPaymentsEnabled: false })),
      gateway.mutation('RefreshStorePaymentAccount', () => HttpResponse.json({ data: { refreshStorePaymentAccount: account({ ...ACTIVE }) } })),
    )
    renderApp('/app/sucursal/pagos')

    expect(await screen.findByText('En revisión')).toBeVisible()
    expect(screen.getByText(/Solo el propietario de la sucursal puede configurar la cuenta/)).toBeVisible()
    expect(screen.queryByRole('button', { name: /Configurar pagos|Continuar configuración|Abrir panel de Stripe/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Actualizar estado' }))
    expect(await screen.findByText('Activos: los clientes pueden pagar con tarjeta')).toBeVisible()
  })

  it('asks to pick a store when the view covers all of them', async () => {
    window.localStorage.setItem(storeChoiceKey('u4'), '__all__')
    server.use(sessionHandler('admin'), gateway.query('Stores', () => HttpResponse.json({ data: { stores: allStores } })))
    renderApp('/app/sucursal/pagos')
    const main = await screen.findByRole('main')
    expect(await within(main).findByRole('heading', { name: 'Selecciona una sucursal' })).toBeVisible()
  })
})

it('sends the owner back from the bare /sucursal/pagos (Stripe return URL) to the screen inside the dashboard', async () => {
  server.use(sessionHandler('owner'), accountQuery(account()))
  renderApp('/sucursal/pagos?x=1')
  expect(await screen.findByRole('heading', { name: 'Pagos' })).toBeVisible()
  expect(screen.getByTestId('location')).toHaveTextContent('/app/sucursal/pagos?x=1')
})
