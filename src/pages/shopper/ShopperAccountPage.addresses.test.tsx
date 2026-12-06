import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { expect, it } from 'vitest'
import { sessionHandler, storeSession } from '../../test/auth'
import { gateway } from '../../test/fixtures'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'

const address = { __typename: 'Address', id: 'addr-1', label: 'Casa', street: 'Calle Primera 123', city: 'Chihuahua', state: 'Chihuahua', zipCode: '31000', isDefault: true }

it('saves and removes the last saved address with visible confirmation', async () => {
  storeSession()
  const user = userEvent.setup()
  let addresses: typeof address[] = []
  server.use(
    sessionHandler('customer'),
    gateway.query('ShopperAddresses', () => HttpResponse.json({ data: { me: { __typename: 'User', id: 'u2', addresses, defaultAddress: addresses[0] ?? null } } })),
    gateway.mutation('AddSavedAddress', ({ variables }) => {
      addresses = [{ ...address, ...variables.address, id: 'addr-1', __typename: 'Address' }]
      return HttpResponse.json({ data: { addUserAddress: { __typename: 'User', id: 'u2', addresses } } })
    }),
    gateway.mutation('RemoveSavedAddress', () => {
      addresses = []
      return HttpResponse.json({ data: { removeUserAddress: { __typename: 'User', id: 'u2', addresses } } })
    }),
  )

  renderApp('/cuenta')
  await screen.findByRole('heading', { name: 'Mi cuenta' })
  await screen.findByText('Aún no tienes direcciones guardadas')
  await user.click(screen.getByRole('button', { name: 'Agregar dirección' }))
  await user.type(screen.getByLabelText('Etiqueta (Casa, Trabajo…)'), 'Casa')
  await user.type(screen.getByLabelText('Calle y número'), 'Calle Primera 123')
  await user.type(screen.getByLabelText('Ciudad'), 'Chihuahua')
  await user.click(screen.getByRole('button', { name: 'Guardar dirección' }))

  expect(await screen.findByText('Dirección guardada.')).toBeVisible()
  const row = screen.getByText('Casa', { selector: 'h3' }).closest('li')!
  await user.click(within(row).getByRole('button', { name: 'Eliminar' }))
  await user.click(within(row).getByRole('button', { name: 'Eliminar dirección' }))

  await waitFor(() => expect(addresses).toHaveLength(0))
  expect(await screen.findByText('Dirección eliminada.')).toBeVisible()
  expect(await screen.findByText('Aún no tienes direcciones guardadas')).toBeVisible()
})
