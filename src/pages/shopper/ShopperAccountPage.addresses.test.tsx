import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { expect, it } from 'vitest'
import { errorResponse, sessionHandler, storeSession } from '../../test/auth'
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
  // Saving an incomplete address says what is missing at the fields.
  await user.click(screen.getByRole('button', { name: 'Guardar dirección' }))
  expect(screen.getByLabelText('Etiqueta (Casa, Trabajo…)')).toHaveFocus()
  expect(screen.getByLabelText('Calle y número')).toHaveAccessibleDescription('Escribe la calle y el número.')
  expect(addresses).toHaveLength(0)
  await user.type(screen.getByLabelText('Etiqueta (Casa, Trabajo…)'), 'Casa')
  await user.type(screen.getByLabelText('Calle y número'), 'Calle Primera 123')
  await user.type(screen.getByLabelText('Ciudad'), 'Chihuahua')
  await user.click(screen.getByRole('button', { name: 'Guardar dirección' }))

  expect(await screen.findByText('Dirección guardada.')).toBeVisible()
  const row = screen.getByText('Casa', { selector: 'h3' }).closest('li')!
  await user.click(within(row).getByRole('button', { name: 'Eliminar' }))
  const dialog = screen.getByRole('alertdialog', { name: '¿Eliminar la dirección Casa?' })
  expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toHaveFocus()
  await user.click(within(dialog).getByRole('button', { name: 'Eliminar dirección' }))

  await waitFor(() => expect(addresses).toHaveLength(0))
  expect(await screen.findByText('Dirección eliminada.')).toBeVisible()
  expect(await screen.findByText('Aún no tienes direcciones guardadas')).toBeVisible()
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
})

it('keeps the address when the confirmation is dismissed, and gives the focus back', async () => {
  storeSession()
  const user = userEvent.setup()
  let removed = false
  server.use(
    sessionHandler('customer'),
    gateway.query('ShopperAddresses', () => HttpResponse.json({ data: { me: { __typename: 'User', id: 'u2', addresses: [address], defaultAddress: address } } })),
    gateway.mutation('RemoveSavedAddress', () => { removed = true; return errorResponse('INTERNAL_SERVER_ERROR') }),
  )
  renderApp('/cuenta')
  const remove = await screen.findByRole('button', { name: 'Eliminar' })
  await user.click(remove)
  fireEvent(screen.getByRole('alertdialog'), new Event('cancel', { cancelable: true }))
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(remove).toHaveFocus()
  await user.click(remove)
  // A click on the backdrop lands on the dialog itself.
  await user.click(screen.getByRole('alertdialog'))
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(removed).toBe(false)

  // A failed deletion is said in the dialog, which stays open.
  await user.click(remove)
  await user.click(screen.getByRole('button', { name: 'Eliminar dirección' }))
  expect(await within(screen.getByRole('alertdialog')).findByRole('alert')).toBeInTheDocument()
  expect(removed).toBe(true)
  expect(screen.queryByText('Mensaje interno del API')).not.toBeInTheDocument()
})

it('translates a rejected password change and never shows the API message', async () => {
  storeSession()
  const user = userEvent.setup()
  server.use(
    sessionHandler('customer'),
    gateway.query('ShopperAddresses', () => HttpResponse.json({ data: { me: { __typename: 'User', id: 'u2', addresses: [], defaultAddress: null } } })),
    gateway.mutation('ChangeCustomerPassword', () => errorResponse('INVALID_CREDENTIALS')),
  )
  renderApp('/cuenta')
  await user.click(await screen.findByRole('button', { name: 'Actualizar contraseña' }))
  expect(screen.getByLabelText('Contraseña actual')).toHaveFocus()
  expect(screen.getByLabelText('Contraseña nueva')).toHaveAccessibleDescription('Usa al menos 10 caracteres.')
  await user.type(screen.getByLabelText('Contraseña actual'), 'anterior-123')
  await user.type(screen.getByLabelText('Contraseña nueva'), 'nueva-clave-123')
  await user.click(screen.getByRole('button', { name: 'Actualizar contraseña' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos.')
  expect(screen.queryByText('Mensaje interno del API')).not.toBeInTheDocument()
})
