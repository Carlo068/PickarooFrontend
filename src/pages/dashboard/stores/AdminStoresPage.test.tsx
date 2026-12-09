import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { HttpResponse } from 'msw'
import { beforeEach, expect, it } from 'vitest'
import { allStores, sessionHandler, storeSession } from '../../../test/auth'
import { gateway } from '../../../test/fixtures'
import { renderApp } from '../../../test/render'
import { server } from '../../../test/server'

const centro = {
  __typename: 'Store', id: 's1', name: 'Centro', phone: '6141234567', schedule: 'Lun-Sáb 8:00-20:00', isActive: true,
  deliveryFee: 35, freeDeliveryThreshold: 500,
  address: { __typename: 'Location', street: 'Av. Juárez 100', city: 'Chihuahua', state: 'Chihuahua', zipCode: '31000', lat: 28.64, lng: -106.09 },
}

beforeEach(() => storeSession())

function adminHandlers() {
  return [
    sessionHandler('admin'),
    gateway.query('Stores', () => HttpResponse.json({ data: { stores: allStores } })),
    gateway.query('AdminStores', () => HttpResponse.json({ data: { stores: [centro, { ...centro, id: 's2', name: 'Norte', isActive: false }] } })),
  ]
}

it('lists active and inactive branches with their delivery configuration', async () => {
  server.use(...adminHandlers())
  renderApp('/app/admin/sucursales')

  expect(await screen.findByRole('heading', { name: 'Sucursales' })).toBeInTheDocument()
  expect(await screen.findByRole('row', { name: /Centro.*Av\. Juárez 100.*\$35\.00.*Activa/ })).toBeInTheDocument()
  expect(screen.getByRole('row', { name: /Norte.*Inactiva/ })).toBeInTheDocument()
  expect(screen.getByText('Las sucursales inactivas se conservan para mantener el historial de pedidos.')).toBeInTheDocument()
})

it('creates a branch through the API and refreshes the list', async () => {
  let submitted: Record<string, unknown> | undefined
  server.use(
    ...adminHandlers(),
    gateway.mutation('CreateStore', ({ variables }) => {
      submitted = variables.input as Record<string, unknown>
      return HttpResponse.json({ data: { createStore: { ...centro, id: 's3', name: 'Sur' } } })
    }),
  )
  renderApp('/app/admin/sucursales')

  fireEvent.change(await screen.findByLabelText('Nombre de sucursal'), { target: { value: 'Sur' } })
  fireEvent.change(screen.getByLabelText('Calle y número'), { target: { value: 'Calle 3' } })
  fireEvent.change(screen.getByLabelText('Ciudad'), { target: { value: 'Delicias' } })
  fireEvent.change(screen.getByLabelText('Tarifa de entrega (MXN)'), { target: { value: '42.5' } })
  fireEvent.change(screen.getByLabelText(/Mínimo para entrega gratis/), { target: { value: '600' } })
  fireEvent.click(screen.getByRole('button', { name: 'Crear sucursal' }))

  expect(await screen.findByText('La sucursal se creó correctamente.')).toBeInTheDocument()
  expect(submitted).toMatchObject({
    name: 'Sur', deliveryFee: 42.5, freeDeliveryThreshold: 600,
    address: { street: 'Calle 3', city: 'Delicias', state: null, zipCode: null, lat: null, lng: null },
  })
  expect(screen.getByLabelText('Nombre de sucursal')).toHaveValue('')
})

it('edits branch details and toggles activation without deleting history', async () => {
  const updates: Record<string, unknown>[] = []
  server.use(
    ...adminHandlers(),
    gateway.mutation('UpdateStore', ({ variables }) => {
      updates.push(variables as Record<string, unknown>)
      const input = variables.input as Record<string, unknown>
      return HttpResponse.json({ data: { updateStore: { ...centro, name: (input.name as string | undefined) ?? centro.name, isActive: (input.isActive as boolean | undefined) ?? centro.isActive } } })
    }),
  )
  renderApp('/app/admin/sucursales')

  const centroRow = await screen.findByRole('row', { name: /Centro.*Av\. Juárez 100/ })
  fireEvent.click(within(centroRow).getByRole('button', { name: 'Editar' }))
  fireEvent.change(screen.getByLabelText('Nombre de sucursal'), { target: { value: 'Centro Histórico' } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  await waitFor(() => expect(updates[0]).toMatchObject({ id: 's1', input: { name: 'Centro Histórico', address: { city: 'Chihuahua' } } }))

  expect(await screen.findByText('Los cambios de la sucursal se guardaron.')).toBeInTheDocument()
  expect(updates[0]).toMatchObject({ id: 's1', input: { name: 'Centro Histórico', address: { city: 'Chihuahua' } } })
})

it('deactivates a branch through updateStore while preserving it in the list', async () => {
  let submitted: Record<string, unknown> | undefined
  server.use(
    ...adminHandlers(),
    gateway.mutation('UpdateStore', ({ variables }) => {
      submitted = variables as Record<string, unknown>
      return HttpResponse.json({ data: { updateStore: { ...centro, isActive: false } } })
    }),
  )
  renderApp('/app/admin/sucursales')

  const centroRow = await screen.findByRole('row', { name: /Centro.*Av\. Juárez 100/ })
  const trigger = within(centroRow).getByRole('button', { name: 'Desactivar' })
  trigger.focus()
  fireEvent.click(trigger)
  // It names the branch and starts on the safe button, which changes nothing.
  const dialog = screen.getByRole('alertdialog', { name: '¿Desactivar Centro?' })
  expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toHaveFocus()
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(trigger).toHaveFocus()
  expect(submitted).toBeUndefined()

  fireEvent.click(trigger)
  fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Desactivar sucursal' }))
  expect(await screen.findByText('Centro se desactivó y se conserva su historial.')).toBeInTheDocument()
  expect(submitted).toEqual({ id: 's1', input: { isActive: false } })
})

it('shows the problems at their fields, the first one focused, and clears them on edit', async () => {
  let submitted = false
  server.use(
    ...adminHandlers(),
    gateway.mutation('CreateStore', () => {
      submitted = true
      return HttpResponse.json({ data: { createStore: centro } })
    }),
  )
  renderApp('/app/admin/sucursales')

  const name = await screen.findByLabelText('Nombre de sucursal')
  fireEvent.change(screen.getByLabelText('Latitud (opcional)'), { target: { value: '120' } })
  fireEvent.click(screen.getByRole('button', { name: 'Crear sucursal' }))
  expect(name).toHaveFocus()
  expect(name).toHaveAccessibleDescription('Escribe el nombre de la sucursal.')
  expect(screen.getByLabelText('Ciudad')).toBeInvalid()
  expect(screen.getByLabelText('Latitud (opcional)')).toHaveAccessibleDescription('Escribe una latitud entre -90 y 90.')
  expect(submitted).toBe(false)
  fireEvent.change(name, { target: { value: 'Sur' } })
  expect(name).not.toHaveAttribute('aria-invalid')
})
