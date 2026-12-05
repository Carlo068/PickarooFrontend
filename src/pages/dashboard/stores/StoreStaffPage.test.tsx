import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { beforeEach, expect, it } from 'vitest'
import { allStores, sessionHandler, storeSession } from '../../../test/auth'
import { gateway } from '../../../test/fixtures'
import { renderApp } from '../../../test/render'
import { server } from '../../../test/server'

const staffMember = { __typename: 'User', id: 'u10', name: 'Ana Gómez', email: 'ana@example.test', role: 'STAFF', isActive: true }
const accessPayload = { __typename: 'Access', userId: 'u10', role: 'STAFF', permissions: ['orders:prepare'], degraded: false, stores: [{ __typename: 'Store', id: 's1', name: 'Centro' }] }

beforeEach(() => {
  storeSession()
  window.localStorage.setItem('pickaroo.currentStore.u4', 's1')
})

function handlers(members = [staffMember]) {
  return [
    sessionHandler('admin'),
    gateway.query('Stores', () => HttpResponse.json({ data: { stores: allStores } })),
    gateway.query('StoreStaff', () => HttpResponse.json({ data: { storeStaff: members } })),
  ]
}

it('lists the selected branch team and assigns by normalized email', async () => {
  const user = userEvent.setup()
  let submitted: Record<string, unknown> | undefined
  server.use(
    ...handlers([]),
    gateway.mutation('AssignStoreStaffByEmail', ({ variables }) => {
      submitted = variables as Record<string, unknown>
      return HttpResponse.json({ data: { assignStoreStaffByEmail: accessPayload } })
    }),
  )
  renderApp('/app/sucursal/personal')

  expect(await screen.findByRole('heading', { name: 'Mi personal' })).toBeInTheDocument()
  expect(await screen.findByText('Esta sucursal aún no tiene personal asignado')).toBeInTheDocument()
  await user.type(screen.getByLabelText('Correo de la cuenta Pickaroo'), '  Ana@Example.Test ')
  await user.selectOptions(screen.getByLabelText('Rol en Pickaroo'), 'MANAGER')
  await user.click(screen.getByRole('button', { name: 'Agregar personal' }))

  expect(await screen.findByRole('status')).toHaveTextContent('Se asignó el acceso.')
  await waitFor(() => expect(submitted).toEqual({ email: 'ana@example.test', storeId: 's1', role: 'MANAGER' }))
})

it('confirms role changes and staff removal for the selected branch only', async () => {
  const user = userEvent.setup()
  const changes: Record<string, unknown>[] = []
  const removals: Record<string, unknown>[] = []
  server.use(
    ...handlers(),
    gateway.mutation('AssignStoreStaffRole', ({ variables }) => {
      changes.push(variables as Record<string, unknown>)
      return HttpResponse.json({ data: { assignStoreStaffRole: accessPayload } })
    }),
    gateway.mutation('RemoveStoreStaff', ({ variables }) => {
      removals.push(variables as Record<string, unknown>)
      return HttpResponse.json({ data: { removeStoreStaff: accessPayload } })
    }),
  )
  renderApp('/app/sucursal/personal')

  const member = (await screen.findByText('ana@example.test')).closest('li')!
  await user.selectOptions(within(member).getByRole('combobox'), 'DELIVERY')
  await user.click(within(member).getByRole('button', { name: 'Cambiar rol' }))
  expect(await screen.findByRole('dialog', { name: 'Confirmar cambio de acceso' })).toBeInTheDocument()
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirmar' }))
  await waitFor(() => expect(changes).toEqual([{ userId: 'u10', storeId: 's1', role: 'DELIVERY' }]))

  await user.click(within(member).getByRole('button', { name: 'Retirar de sucursal' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirmar' }))
  await waitFor(() => expect(removals).toEqual([{ userId: 'u10', storeId: 's1' }]))
})
