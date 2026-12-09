import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { beforeEach, expect, it } from 'vitest'
import { adminAccess, adminUser, allStores, errorResponse, menus, sessionHandler, storeSession } from '../../../test/auth'
import { gateway } from '../../../test/fixtures'
import { renderApp } from '../../../test/render'
import { server } from '../../../test/server'

const staffMember = { __typename: 'User', id: 'u10', name: 'Ana Gómez', email: 'ana@example.test', role: 'STAFF', isActive: true }
const accessPayload = { __typename: 'Access', userId: 'u10', role: 'STAFF', permissions: ['orders:prepare'], degraded: false, stores: [{ __typename: 'Store', id: 's1', name: 'Centro' }] }

beforeEach(() => {
  storeSession()
  window.localStorage.setItem('pickaroo.currentStore.u4', 's1')
})

const pendingInvitation = {
  __typename: 'StoreInvitation', id: 'i1', kind: 'EMPLOYEE', role: 'DELIVERY', email: 'nuevo@example.test', name: null, status: 'PENDING',
  expired: true, expiresAt: '2026-11-01T12:00:00.000Z', emailStatus: 'FAILED',
}

function handlers(members = [staffMember], invitations: unknown[] = []) {
  return [
    gateway.query('StoreInvitations', () => HttpResponse.json({ data: { storeInvitations: invitations } })),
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
  const roleDialog = await screen.findByRole('alertdialog', { name: /^¿Cambiar el rol de .+ a Repartidor\?$/ })
  await user.click(within(roleDialog).getByRole('button', { name: 'Cambiar rol' }))
  await waitFor(() => expect(changes).toEqual([{ userId: 'u10', storeId: 's1', role: 'DELIVERY' }]))

  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())

  const remove = within(member).getByRole('button', { name: 'Retirar de sucursal' })
  await user.click(remove)
  const dialog = screen.getByRole('alertdialog', { name: /^¿Retirar a .+ de Centro\?$/ })
  expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toHaveFocus()
  await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
  expect(removals).toEqual([])
  expect(remove).toHaveFocus()
  await user.click(remove)
  await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Retirar de sucursal' }))
  await waitFor(() => expect(removals).toEqual([{ userId: 'u10', storeId: 's1' }]))
})

it('lists the pending invitations of the branch and resends one', async () => {
  const user = userEvent.setup()
  const reissued: unknown[] = []
  let invitations = [pendingInvitation, { ...pendingInvitation, id: 'i2', email: 'aceptada@example.test', status: 'ACCEPTED' }]
  server.use(
    gateway.query('StoreInvitations', ({ variables }) => {
      expect(variables.storeId).toBe('s1')
      return HttpResponse.json({ data: { storeInvitations: invitations } })
    }),
    gateway.mutation('ReissueStoreInvitation', ({ variables }) => {
      reissued.push(variables.id)
      invitations = [{ ...pendingInvitation, expired: false, expiresAt: '2027-01-01T12:00:00.000Z', emailStatus: 'SENT' }]
      return HttpResponse.json({ data: { reissueStoreInvitation: invitations[0] } })
    }),
    ...handlers(),
  )
  renderApp('/app/sucursal/personal')

  const section = (await screen.findByRole('heading', { name: 'Invitaciones' })).closest('section')!
  expect(await within(section).findByText('nuevo@example.test')).toBeInTheDocument()
  expect(within(section).queryByText('aceptada@example.test')).not.toBeInTheDocument()
  expect(within(section).getByText(/Repartidor · Venció el/)).toBeInTheDocument()
  expect(within(section).getByText('No se pudo enviar el correo')).toBeInTheDocument()
  await user.click(within(section).getByRole('button', { name: 'Reenviar' }))
  expect(await within(section).findByRole('status')).toHaveTextContent('Se reenvió la invitación a nuevo@example.test.')
  expect(reissued).toEqual(['i1'])
  expect(await within(section).findByText(/Repartidor · Vence/)).toBeInTheDocument()
})

it('hides the invitations for a user who may not list them', async () => {
  server.use(gateway.query('StoreInvitations', () => HttpResponse.json({ errors: [{ message: 'x', extensions: { code: 'FORBIDDEN', reason: 'PERMISSION_REQUIRED' } }] })), ...handlers())
  renderApp('/app/sucursal/personal')
  expect(await screen.findByText('ana@example.test')).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Invitaciones' })).not.toBeInTheDocument())
})

const failedInvitation = { ...pendingInvitation, expired: false, emailStatus: 'SENT' }

it('shows a failed resend as an error only, and resets the notices when the branch changes', async () => {
  const user = userEvent.setup()
  const queried: string[] = []
  server.use(
    gateway.query('StoreInvitations', ({ variables }) => {
      queried.push(variables.storeId as string)
      return HttpResponse.json({ data: { storeInvitations: variables.storeId === 's1' ? [failedInvitation] : [] } })
    }),
    gateway.mutation('ReissueStoreInvitation', () => errorResponse('RATE_LIMITED')),
    ...handlers(),
  )
  renderApp('/app/sucursal/personal')

  const section = (await screen.findByRole('heading', { name: 'Invitaciones' })).closest('section')!
  await user.click(await within(section).findByRole('button', { name: 'Reenviar' }))
  expect(await within(section).findByRole('alert')).toHaveTextContent('Demasiados intentos')
  expect(within(section).queryByRole('status')).not.toBeInTheDocument()

  await user.selectOptions(screen.getByRole('combobox', { name: 'Sucursal' }), 'Norte')
  await waitFor(() => expect(queried).toContain('s2'))
  const next = (await screen.findByRole('heading', { name: 'Invitaciones' })).closest('section')!
  expect(await within(next).findByText('No hay invitaciones pendientes.')).toBeInTheDocument()
  expect(within(next).queryByRole('alert')).not.toBeInTheDocument()
})

it('tells a resend that worked but could not refresh the list as one notice, not as an error', async () => {
  const user = userEvent.setup()
  let listCalls = 0
  server.use(
    gateway.query('StoreInvitations', () => {
      listCalls++
      return listCalls === 1 ? HttpResponse.json({ data: { storeInvitations: [failedInvitation] } }) : errorResponse('SERVICE_UNAVAILABLE')
    }),
    gateway.mutation('ReissueStoreInvitation', () => HttpResponse.json({ data: { reissueStoreInvitation: failedInvitation } })),
    ...handlers(),
  )
  renderApp('/app/sucursal/personal')

  const section = (await screen.findByRole('heading', { name: 'Invitaciones' })).closest('section')!
  await user.click(await within(section).findByRole('button', { name: 'Reenviar' }))
  expect(await within(section).findByRole('status')).toHaveTextContent('Se reenvió la invitación a nuevo@example.test, pero no pudimos actualizar la lista.')
  expect(within(section).queryByRole('alert')).not.toBeInTheDocument()
})

it('does not even ask for the invitations of an account that is neither OWNER nor ADMIN', async () => {
  const manager = { ...adminUser, role: 'MANAGER' }
  server.use(
    gateway.query('Session', () => HttpResponse.json({ data: { me: manager, myAccess: adminAccess, myMenu: menus.admin } })),
    ...handlers().slice(1),
  )
  renderApp('/app/sucursal/personal')
  expect(await screen.findByText('ana@example.test')).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Invitaciones' })).not.toBeInTheDocument()
})
