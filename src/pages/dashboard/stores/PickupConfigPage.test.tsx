import { fireEvent, screen, waitFor } from '@testing-library/react'
import { HttpResponse } from 'msw'
import { beforeEach, expect, it } from 'vitest'
import { sessionHandler, storeSession } from '../../../test/auth'
import { gateway } from '../../../test/fixtures'
import { renderApp } from '../../../test/render'
import { server } from '../../../test/server'

const branch = {
  __typename: 'Store', id: 's1', name: 'Centro', phone: '6141234567', schedule: null, isActive: true,
  deliveryFee: 35, freeDeliveryThreshold: null,
  address: { __typename: 'Location', street: 'Av. Juárez 100', city: 'Chihuahua', state: 'Chihuahua', zipCode: '31000', lat: 28.64, lng: -106.09 },
}
const configured = {
  enabled: true, timeZone: 'America/Chihuahua', slotMinutes: 30, capacityPerSlot: 10, leadMinutes: 60,
  hours: [{ dayOfWeek: 1, open: '08:00', close: '20:00' }],
}

beforeEach(() => storeSession())

function ownerHandlers(pickupConfig = configured) {
  return [
    sessionHandler('owner'),
    gateway.query('PickupStore', () => HttpResponse.json({ data: { store: { ...branch, pickupConfig } } })),
  ]
}

it('loads the assigned branch configuration and saves changes through PickarooAPI', async () => {
  let submitted: Record<string, unknown> | undefined
  server.use(
    ...ownerHandlers(),
    gateway.mutation('UpdateStore', ({ variables }) => {
      submitted = variables as Record<string, unknown>
      return HttpResponse.json({ data: { updateStore: { ...branch, pickupConfig: (variables.input as { pickupConfig: typeof configured }).pickupConfig } } })
    }),
  )
  renderApp('/app/sucursal/sucursales')

  expect(await screen.findByRole('heading', { name: 'Pickup por sucursal' })).toBeInTheDocument()
  expect(await screen.findByRole('heading', { name: 'Horarios y capacidad' })).toBeInTheDocument()
  expect(screen.getByLabelText('Lunes')).toBeChecked()
  fireEvent.change(screen.getByLabelText('Duración de cada turno'), { target: { value: '60' } })
  fireEvent.change(screen.getByLabelText('Pedidos por turno'), { target: { value: '14' } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardar configuración' }))

  expect(await screen.findByText('La configuración de pickup se guardó correctamente.')).toBeInTheDocument()
  await waitFor(() => expect(submitted).toMatchObject({
    id: 's1', input: { pickupConfig: { enabled: true, timeZone: 'America/Chihuahua', slotMinutes: 60, capacityPerSlot: 14, leadMinutes: 60, hours: configured.hours } },
  }))
})

it('requires at least one pickup day before enabling the service', async () => {
  server.use(...ownerHandlers({ ...configured, enabled: false, hours: [] }))
  renderApp('/app/sucursal/sucursales')

  await screen.findByRole('heading', { name: 'Horarios y capacidad' })
  fireEvent.click(screen.getAllByRole('checkbox')[0])
  fireEvent.click(screen.getByRole('button', { name: 'Guardar configuración' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('Activa al menos un día con horario para aceptar pedidos pickup.')
})
