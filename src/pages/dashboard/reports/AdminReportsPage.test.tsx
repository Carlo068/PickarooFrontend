import { fireEvent, screen, waitFor } from '@testing-library/react'
import { HttpResponse } from 'msw'
import { beforeEach, expect, it } from 'vitest'
import { storeChoiceKey } from '../../../dashboard/storeChoice'
import { allStores, sessionHandler, storeSession } from '../../../test/auth'
import { gateway, stores } from '../../../test/fixtures'
import { renderApp } from '../../../test/render'
import { server } from '../../../test/server'
import { formatMoney } from '../../../format'

beforeEach(() => {
  storeSession()
  window.localStorage.setItem(storeChoiceKey('u4'), 's1')
})

it('shows backend sales and package demand for the selected store and UTC date range', async () => {
  const salesVariables: Record<string, unknown>[] = []
  const demandVariables: Record<string, unknown>[] = []
  server.use(
    sessionHandler('admin'),
    gateway.query('Stores', () => HttpResponse.json({ data: { stores: allStores } })),
    gateway.query('AdminSalesReport', ({ variables }) => {
      salesVariables.push(variables)
      return HttpResponse.json({ data: { salesReport: [
        { storeId: 's1', storeName: 'Centro', type: 'PRODUCT', itemId: 'p1', name: 'Kiwi', quantity: 10, revenue: 250, orderCount: 6 },
        { storeId: 's1', storeName: 'Centro', type: 'PACKAGE', itemId: 'b1', name: 'Paquete fruta', quantity: 2, revenue: 100, orderCount: 2 },
      ] } })
    }),
    gateway.query('AdminPackageComponentDemand', ({ variables }) => {
      demandVariables.push(variables)
      return HttpResponse.json({ data: { packageComponentDemand: [
        { storeId: 's1', storeName: 'Centro', productId: 'p2', name: 'Aguacate', quantityNeeded: 4, packagesSold: 2, inPackages: 1 },
      ] } })
    }),
  )

  renderApp('/app/admin/reportes')
  expect(await screen.findByRole('heading', { name: 'Reportes' })).toBeInTheDocument()
  expect(await screen.findByRole('heading', { name: 'Demanda de componentes de paquetes' })).toBeInTheDocument()
  expect(screen.getAllByText('Kiwi')).toHaveLength(2)
  expect(screen.getAllByText('Paquete fruta')).toHaveLength(2)
  expect(screen.getByRole('row', { name: /Aguacate/ })).toBeInTheDocument()
  expect(screen.getByText(formatMoney(350, 'es'))).toBeInTheDocument()
  expect(screen.getByRole('figure', { name: 'Artículos con más ingresos' })).toBeInTheDocument()
  await waitFor(() => expect(salesVariables[0]).toMatchObject({ storeId: 's1' }))

  fireEvent.change(screen.getByLabelText('Desde (UTC)'), { target: { value: '2026-11-01' } })
  fireEvent.change(screen.getByLabelText('Hasta (UTC)'), { target: { value: '2026-11-30' } })
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar fechas' }))

  await waitFor(() => {
    expect(salesVariables.at(-1)).toMatchObject({ from: '2026-11-01T00:00:00.000Z', to: '2026-11-30T23:59:59.999Z', storeId: 's1' })
    expect(demandVariables.at(-1)).toMatchObject({ from: '2026-11-01T00:00:00.000Z', to: '2026-11-30T23:59:59.999Z', storeId: 's1' })
  })
})

it('shows separate empty and retry states for each report', async () => {
  server.use(
    sessionHandler('admin'),
    gateway.query('Stores', () => HttpResponse.json({ data: { stores } })),
    gateway.query('AdminSalesReport', () => HttpResponse.json({ errors: [{ message: 'unavailable' }] }, { status: 503 })),
    gateway.query('AdminPackageComponentDemand', () => HttpResponse.json({ data: { packageComponentDemand: [] } })),
  )

  renderApp('/app/admin/reportes')
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
  expect(await screen.findByText('No hay demanda de componentes de paquetes en este periodo')).toBeInTheDocument()
})

it('rejects a reversed date range without changing the applied query', async () => {
  let calls = 0
  server.use(
    sessionHandler('admin'),
    gateway.query('Stores', () => HttpResponse.json({ data: { stores: allStores } })),
    gateway.query('AdminSalesReport', () => {
      calls += 1
      return HttpResponse.json({ data: { salesReport: [] } })
    }),
    gateway.query('AdminPackageComponentDemand', () => HttpResponse.json({ data: { packageComponentDemand: [] } })),
  )

  renderApp('/app/admin/reportes')
  await screen.findByText('No hay ventas entregadas en este periodo')
  fireEvent.change(screen.getByLabelText('Desde (UTC)'), { target: { value: '2026-12-20' } })
  fireEvent.change(screen.getByLabelText('Hasta (UTC)'), { target: { value: '2026-12-01' } })
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar fechas' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('La fecha inicial debe ser igual o anterior a la fecha final.')
  expect(calls).toBe(1)
})
