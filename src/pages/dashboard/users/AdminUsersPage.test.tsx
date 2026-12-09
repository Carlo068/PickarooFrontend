import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { beforeEach, expect, it } from 'vitest'
import { allStores, sessionHandler, storeSession } from '../../../test/auth'
import { gateway } from '../../../test/fixtures'
import { renderApp } from '../../../test/render'
import { server } from '../../../test/server'

const accounts = [
  { __typename: 'User', id: 'u5', name: 'Ana Gómez', email: 'ana@pickaroo.test', role: 'CUSTOMER', isActive: true, createdAt: '2026-11-20T12:00:00.000Z' },
  { __typename: 'User', id: 'u4', name: 'Rosa Admin', email: 'rosa@pickaroo.test', role: 'ADMIN', isActive: true, createdAt: '2026-11-19T12:00:00.000Z' },
]
const centro = { __typename: 'Store', id: 's1', name: 'Centro', isActive: true, address: { __typename: 'Location', street: 'Av. Juárez 100', city: 'Chihuahua' } }
const norte = { __typename: 'Store', id: 's2', name: 'Norte', isActive: true, address: { __typename: 'Location', street: 'Av. Tecnológico 200', city: 'Chihuahua' } }
const roles = ['CUSTOMER', 'STAFF', 'DELIVERY', 'MANAGER', 'ADMIN'].map(name => ({
  __typename: 'RoleInfo', name, description: `${name} role`, inherits: [], permissions: [`${name.toLowerCase()}:direct`],
  effectivePermissions: name === 'STAFF' ? ['orders:prepare', 'stock:manage'] : [`${name.toLowerCase()}:direct`], userCount: 1,
}))

beforeEach(() => storeSession())

function adminHandlers(degraded = false) {
  let currentRole = 'CUSTOMER'
  let currentActive = true
  let assigned = [centro]
  const access = () => ({ __typename: 'Access', userId: 'u5', role: currentRole, permissions: currentRole === 'STAFF' ? ['orders:prepare', 'stock:manage'] : [], degraded, stores: assigned })
  return {
    getRole: () => currentRole,
    getStores: () => assigned,
    getActive: () => currentActive,
    handlers: [
      sessionHandler('admin'),
      gateway.query('Stores', () => HttpResponse.json({ data: { stores: allStores } })),
      gateway.query('AdminUsers', () => HttpResponse.json({ data: { users: accounts.map(account => account.id === 'u5' ? { ...account, role: currentRole, isActive: currentActive } : account) } })),
      gateway.query('AdminRoles', () => HttpResponse.json({ data: { roles } })),
      gateway.query('AdminAssignableStores', () => HttpResponse.json({ data: { stores: [centro, norte] } })),
      gateway.query('AdminUserAccess', ({ variables }) => HttpResponse.json({ data: { userAccess: variables.userId === 'u5' ? access() : { ...access(), userId: 'u4', role: 'ADMIN', permissions: ['users:manage'], stores: [] } } })),
      gateway.mutation('AssignUserRole', ({ variables }) => {
        currentRole = String(variables.role)
        return HttpResponse.json({ data: { assignRole: access() } })
      }),
      gateway.mutation('AssignUserToStore', ({ variables }) => {
        assigned = [...assigned, variables.storeId === 's2' ? norte : centro]
        return HttpResponse.json({ data: { assignUserToStore: access() } })
      }),
      gateway.mutation('RemoveUserFromStore', ({ variables }) => {
        assigned = assigned.filter(store => store.id !== variables.storeId)
        return HttpResponse.json({ data: { removeUserFromStore: access() } })
      }),
      gateway.mutation('SetUserActive', ({ variables }) => {
        currentActive = Boolean(variables.active)
        return HttpResponse.json({ data: { setUserActive: { ...accounts[0], isActive: currentActive } } })
      }),
    ],
  }
}

it('loads the shared directory and details, and requires explicit confirmation before changing a role', async () => {
  const user = userEvent.setup()
  const fixture = adminHandlers()
  server.use(...fixture.handlers)
  renderApp('/app/admin/usuarios')

  await user.click(await screen.findByRole('button', { name: 'Seleccionar Ana Gómez, ana@pickaroo.test' }))
  expect(await screen.findByText('Av. Juárez 100, Chihuahua')).toBeInTheDocument()
  await user.selectOptions(screen.getByLabelText('Rol'), 'STAFF')
  await user.click(screen.getByRole('button', { name: 'Cambiar rol' }))

  const dialog = await screen.findByRole('alertdialog', { name: '¿Cambiar el rol de Ana Gómez a Personal?' })
  expect(screen.getByText(/revocará las sesiones y tokens de actualización/)).toBeInTheDocument()
  expect(fixture.getRole()).toBe('CUSTOMER')
  await user.click(within(dialog).getByRole('button', { name: 'Cambiar rol' }))
  await waitFor(() => expect(fixture.getRole()).toBe('STAFF'))
  expect(await screen.findByText('Se actualizó el rol de Ana Gómez.')).toBeInTheDocument()
  expect(await screen.findByText('orders:prepare')).toBeInTheDocument()
})

it('confirms store assignment and refreshes the access shown for the account', async () => {
  const user = userEvent.setup()
  const fixture = adminHandlers()
  server.use(...fixture.handlers)
  renderApp('/app/admin/usuarios')

  await user.click(await screen.findByRole('button', { name: 'Seleccionar Ana Gómez, ana@pickaroo.test' }))
  await user.selectOptions(await screen.findByRole('combobox', { name: 'Asignar sucursal' }), 's2')
  await user.click(screen.getByRole('button', { name: 'Asignar sucursal' }))
  const dialog = await screen.findByRole('alertdialog', { name: '¿Asignar Norte a Ana Gómez?' })
  expect(dialog).toHaveTextContent('Se asignará la sucursal Norte.')
  expect(fixture.getStores()).toEqual([centro])
  await user.click(within(dialog).getByRole('button', { name: 'Asignar sucursal' }))

  await waitFor(() => expect(fixture.getStores()).toEqual([centro, norte]))
  expect(await screen.findByText('Se asignó la sucursal.')).toBeInTheDocument()
  expect(await screen.findByText('Av. Tecnológico 200, Chihuahua')).toBeInTheDocument()
})

it('does not offer access changes to the signed-in administrator account', async () => {
  const user = userEvent.setup()
  const fixture = adminHandlers()
  server.use(...fixture.handlers)
  renderApp('/app/admin/usuarios')

  await user.click(await screen.findByRole('button', { name: 'Seleccionar Rosa Admin, rosa@pickaroo.test' }))
  expect(await screen.findByText('No puedes cambiar tu propio rol. El backend también bloquea esta operación.')).toBeInTheDocument()
  expect(screen.getByLabelText('Rol')).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Cambiar rol' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Desactivar cuenta' })).toBeDisabled()
  expect(fixture.getRole()).toBe('CUSTOMER')
  expect(fixture.getStores()).toEqual([centro])
})

it('requires confirmation to deactivate and reactivate an account, and preserves the directory state', async () => {
  const user = userEvent.setup()
  const fixture = adminHandlers()
  server.use(...fixture.handlers)
  renderApp('/app/admin/usuarios')

  await user.click(await screen.findByRole('button', { name: 'Seleccionar Ana Gómez, ana@pickaroo.test' }))
  await user.click(screen.getByRole('button', { name: 'Desactivar cuenta' }))
  const deactivate = await screen.findByRole('alertdialog', { name: '¿Desactivar la cuenta de Ana Gómez?' })
  expect(deactivate).toHaveTextContent('se conservarán sus pedidos e historial.')
  expect(within(deactivate).getByRole('button', { name: 'Cancelar' })).toHaveFocus()
  expect(fixture.getActive()).toBe(true)
  await user.click(within(deactivate).getByRole('button', { name: 'Desactivar cuenta' }))

  expect(await screen.findByText('Se desactivó la cuenta de Ana Gómez y se cerraron sus sesiones.')).toBeInTheDocument()
  expect(await screen.findByText('Inactiva')).toBeInTheDocument()
  expect(fixture.getActive()).toBe(false)

  await user.click(screen.getByRole('button', { name: 'Reactivar cuenta' }))
  const reactivate = await screen.findByRole('alertdialog', { name: '¿Reactivar la cuenta de Ana Gómez?' })
  expect(reactivate).toHaveTextContent('tendrá que hacerlo de nuevo en cada dispositivo.')
  await user.click(within(reactivate).getByRole('button', { name: 'Reactivar cuenta' }))
  expect(await screen.findByText('Se reactivó la cuenta de Ana Gómez. Debe iniciar sesión de nuevo.')).toBeInTheDocument()
  expect(fixture.getActive()).toBe(true)
})

it('blocks access changes while the RBAC service reports degraded access', async () => {
  const user = userEvent.setup()
  const fixture = adminHandlers(true)
  server.use(...fixture.handlers)
  renderApp('/app/admin/usuarios')

  await user.click(await screen.findByRole('button', { name: 'Seleccionar Ana Gómez, ana@pickaroo.test' }))
  expect(await screen.findByText('El servicio de roles reporta acceso degradado. No asignes permisos hasta que se recupere.')).toBeInTheDocument()
  expect(screen.getByLabelText('Rol')).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Cambiar rol' })).toBeDisabled()
  expect(fixture.getRole()).toBe('CUSTOMER')
})

it('confirms before removing a branch assignment', async () => {
  const user = userEvent.setup()
  const fixture = adminHandlers()
  server.use(...fixture.handlers)
  renderApp('/app/admin/usuarios')

  await user.click(await screen.findByRole('button', { name: 'Seleccionar Ana Gómez, ana@pickaroo.test' }))
  await user.click(await screen.findByRole('button', { name: 'Quitar' }))
  const dialog = await screen.findByRole('alertdialog', { name: '¿Quitar Centro a Ana Gómez?' })
  expect(dialog).toHaveTextContent('Se quitará la sucursal Centro.')
  expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toHaveFocus()
  expect(fixture.getStores()).toEqual([centro])
  await user.click(within(dialog).getByRole('button', { name: 'Quitar sucursal' }))

  await waitFor(() => expect(fixture.getStores()).toEqual([]))
  expect(await screen.findByText('Se quitó la asignación de sucursal.')).toBeInTheDocument()
  expect(await screen.findByText('No hay sucursales asignadas.')).toBeInTheDocument()
})
