import { useMutation, useQuery } from '@apollo/client/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import { EmptyState } from '../../../components/EmptyState'
import { ErrorNotice } from '../../../components/ErrorNotice'
import { RowsSkeleton, TableSkeleton } from '../../../components/Skeleton'
import type { UserRole } from '../../../gql/graphql'
import { useAuth } from '../../../auth/useAuth'
import {
  AdminRolesQuery,
  AdminAssignableStoresQuery,
  AdminUserAccessQuery,
  AdminUsersQuery,
  AssignUserRoleMutation,
  AssignUserToStoreMutation,
  RemoveUserFromStoreMutation,
  SetUserActiveMutation,
} from '../../../graphql/operations'
import type { AdminRolesQuery as RolesResult } from '../../../gql/graphql'
import { useDocumentTitle } from '../../../i18n/useDocumentTitle'

const PAGE_SIZE = 20
type AdminRole = RolesResult['roles'][number]
type PendingAction = { userId: string } & ({ kind: 'role'; role: UserRole } | { kind: 'addStore'; storeId: string } | { kind: 'removeStore'; storeId: string } | { kind: 'account'; active: boolean })

const OPERATIONS: Record<PendingAction['kind'], string> = { role: 'AssignUserRole', addStore: 'AssignUserToStore', removeStore: 'RemoveUserFromStore', account: 'SetUserActive' }

function AdminUsersPage() {
  const { t, i18n } = useTranslation()
  const { user: currentUser } = useAuth()
  const [offset, setOffset] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [roleDraft, setRoleDraft] = useState<{ userId: string; role: UserRole } | null>(null)
  const [storeDraft, setStoreDraft] = useState('')
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)
  const [failure, setFailure] = useState<{ error: unknown; operation: string } | null>(null)
  // The account of the pending change is no longer the one on screen.
  const [stale, setStale] = useState(false)
  const [notice, setNotice] = useState('')
  useDocumentTitle('menu.usuarios')

  const users = useQuery(AdminUsersQuery, { variables: { limit: PAGE_SIZE + 1, offset }, fetchPolicy: 'cache-and-network' })
  const roles = useQuery(AdminRolesQuery, { fetchPolicy: 'cache-and-network' })
  const stores = useQuery(AdminAssignableStoresQuery, { variables: { activeOnly: false }, fetchPolicy: 'cache-and-network' })
  const selectedUser = users.data?.users.find(item => item.id === selectedId) ?? null
  const access = useQuery(AdminUserAccessQuery, {
    variables: { userId: selectedId ?? '' },
    skip: !selectedId,
    fetchPolicy: 'cache-and-network',
  })
  const [assignRole, roleMutation] = useMutation(AssignUserRoleMutation)
  const [assignStore, addStoreMutation] = useMutation(AssignUserToStoreMutation)
  const [removeStore, removeStoreMutation] = useMutation(RemoveUserFromStoreMutation)
  const [setUserActive, accountMutation] = useMutation(SetUserActiveMutation)
  const saving = roleMutation.loading || addStoreMutation.loading || removeStoreMutation.loading || accountMutation.loading
  const pageData = users.data?.users ?? []
  const rows = pageData.slice(0, PAGE_SIZE)
  const hasNextPage = pageData.length > PAGE_SIZE
  const selectedAccess = access.data?.userAccess?.userId === selectedId ? access.data.userAccess : null
  const currentRole = selectedUser?.role
  const chosenRole = selectedUser ? (roleDraft?.userId === selectedUser.id ? roleDraft.role : currentRole) : undefined
  const availableStores = stores.data?.stores ?? []
  const assignedIds = new Set(selectedAccess?.stores.map(store => store.id) ?? [])
  const unassignedStores = availableStores.filter(store => !assignedIds.has(store.id))
  const currentRoleInfo: AdminRole | undefined = roles.data?.roles.find(item => item.name === selectedAccess?.role)
  const accessLocked = Boolean(selectedAccess?.degraded || selectedUser?.isActive === false)

  async function refreshAccess() {
    await Promise.all([users.refetch(), roles.refetch(), selectedId ? access.refetch() : Promise.resolve()])
  }

  async function confirmAction() {
    if (!selectedUser || !pendingAction || pendingAction.userId !== selectedUser.id) {
      setPendingAction(null)
      setStale(true)
      return
    }
    setFailure(null)
    setStale(false)
    setNotice('')
    try {
      if (pendingAction.kind === 'role') {
        await assignRole({ variables: { userId: selectedUser.id, role: pendingAction.role } })
        setRoleDraft(null)
        setNotice(t('adminUsers.roleUpdated', { name: selectedUser.name }))
      } else if (pendingAction.kind === 'addStore') {
        await assignStore({ variables: { userId: selectedUser.id, storeId: pendingAction.storeId } })
        setStoreDraft('')
        setNotice(t('adminUsers.storeAdded'))
      } else if (pendingAction.kind === 'account') {
        await setUserActive({ variables: { userId: selectedUser.id, active: pendingAction.active } })
        setNotice(t(pendingAction.active ? 'adminUsers.accountReactivated' : 'adminUsers.accountDeactivated', { name: selectedUser.name }))
      } else {
        await removeStore({ variables: { userId: selectedUser.id, storeId: pendingAction.storeId } })
        setNotice(t('adminUsers.storeRemoved'))
      }
      await refreshAccess()
      setPendingAction(null)
    } catch (reason) {
      setPendingAction(null)
      setFailure({ error: reason, operation: OPERATIONS[pendingAction.kind] })
    }
  }

  /** What the confirmation of each change says: who and what it affects, and the verb of its button. */
  function confirmation(action: PendingAction) {
    const name = selectedUser?.name ?? ''
    const warning = t('adminUsers.sessionWarning', { name })
    if (action.kind === 'role') {
      return { title: t('adminUsers.confirmRoleTitle', { name, role: t(`roles.${action.role}`) }), text: warning, confirmLabel: t('adminUsers.saveRole'), danger: false }
    }
    if (action.kind === 'account') {
      return action.active
        ? { title: t('adminUsers.confirmReactivateTitle', { name }), text: t('adminUsers.confirmReactivateAccount'), confirmLabel: t('adminUsers.reactivateAccount'), danger: false }
        : { title: t('adminUsers.confirmDeactivateTitle', { name }), text: t('adminUsers.confirmDeactivateAccount'), confirmLabel: t('adminUsers.deactivateAccount'), danger: true }
    }
    const store = availableStores.find(item => item.id === action.storeId)?.name ?? ''
    return action.kind === 'addStore'
      ? { title: t('adminUsers.confirmAddTitle', { name, store }), text: `${t('adminUsers.confirmAddStore', { store })} ${warning}`, confirmLabel: t('adminUsers.addStore'), danger: false }
      : { title: t('adminUsers.confirmRemoveTitle', { name, store }), text: `${t('adminUsers.confirmRemoveStore', { store })} ${warning}`, confirmLabel: t('adminUsers.removeStoreConfirm'), danger: true }
  }

  const formatDate = (date: string) => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' }).format(new Date(date))

  return (
    <div className="mx-auto flex max-w-300 flex-col gap-6">
      <header>
        <p className="text-sm font-medium text-text">{t('adminUsers.kicker')}</p>
        <h1 className="page-title mt-1">{t('adminUsers.title')}</h1>
        <p className="mt-2 max-w-3xl text-sm text-body">{t('adminUsers.description')}</p>
      </header>

      {stale && <p className="notice notice-negative" role="alert">{t('adminUsers.staleAction')}</p>}
      {failure && <ErrorNotice error={failure.error} operation={failure.operation} />}
      {notice && <p className="notice notice-positive" role="status">{notice}</p>}

      <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(360px,.9fr)]">
        <section className="min-w-0 rounded-2xl border border-line bg-canvas p-4 sm:p-6" aria-labelledby="users-heading">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div><h2 id="users-heading" className="text-title-small font-bold">{t('adminUsers.directory')}</h2><p className="mt-1 text-sm text-body">{t('adminUsers.directoryDescription')}</p></div>
            <span className="text-sm text-body">{t('adminUsers.page', { page: Math.floor(offset / PAGE_SIZE) + 1 })}</span>
          </div>
          {users.loading && !users.data && <TableSkeleton label={t('adminUsers.loading')} />}
          {users.error && !users.data && <ErrorNotice error={users.error} operation="AdminUsers" title={t('adminUsers.loadFailed')} onRetry={() => void users.refetch()} />}
          {users.data && rows.length === 0 && <EmptyState title={t('adminUsers.emptyTitle')} text={t('adminUsers.emptyText')} />}
          {rows.length > 0 && <div className="table-frame">
            <table className="data-table min-w-135">
              <thead><tr><th scope="col">{t('adminUsers.user')}</th><th scope="col">{t('adminUsers.role')}</th><th scope="col">{t('adminUsers.created')}</th></tr></thead>
              <tbody>{rows.map(item => <tr key={item.id} className={selectedId === item.id ? 'is-selected' : undefined}>
                <td><button type="button" className="min-h-11 text-left font-medium disabled:cursor-not-allowed" aria-label={t('adminUsers.selectUser', { name: item.name, email: item.email })} aria-pressed={selectedId === item.id} disabled={saving || !!pendingAction} onClick={() => { setSelectedId(item.id); setRoleDraft(null); setFailure(null); setStale(false); setNotice('') }}><span className="underline underline-offset-4">{item.name}</span><span className="block font-normal text-body">{item.email}</span></button></td>
                <td>{t(`roles.${item.role}`)}</td><td>{formatDate(item.createdAt)}</td>
              </tr>)}</tbody>
            </table>
          </div>}
          {users.error && users.data && <p className="notice notice-warning mt-3" role="status">{t('adminUsers.staleData')}</p>}
          <div className="mt-4 flex justify-between gap-3">
            <button className="btn-secondary" type="button" disabled={offset === 0 || users.loading || saving || !!pendingAction} onClick={() => setOffset(value => Math.max(0, value - PAGE_SIZE))}>{t('adminUsers.previous')}</button>
            <button className="btn-secondary" type="button" disabled={!hasNextPage || users.loading || saving || !!pendingAction} onClick={() => { setOffset(value => value + PAGE_SIZE); setSelectedId(null) }}>{t('adminUsers.next')}</button>
          </div>
        </section>

        <section className="min-w-0 rounded-2xl border border-line bg-canvas p-4 sm:p-6" aria-labelledby="access-heading">
          <h2 id="access-heading" className="text-title-small font-bold">{t('adminUsers.accessTitle')}</h2>
          {!selectedUser && <div className="mt-4"><EmptyState title={t('adminUsers.selectTitle')} text={t('adminUsers.selectText')} /></div>}
          {selectedUser && <>
            <div className="mt-4 border-b border-line pb-4"><h3 className="font-bold">{selectedUser.name}</h3><p className="text-sm break-words text-body">{selectedUser.email}</p><p className="mt-1 text-sm text-body">{selectedUser.isActive ? t('adminUsers.active') : t('adminUsers.inactive')}</p>
              <button className={`btn-secondary mt-3 ${selectedUser.isActive ? 'text-negative' : ''}`} type="button" disabled={saving || selectedUser.id === currentUser?.id} onClick={() => setPendingAction({ userId: selectedUser.id, kind: 'account', active: !selectedUser.isActive })}>{t(selectedUser.isActive ? 'adminUsers.deactivateAccount' : 'adminUsers.reactivateAccount')}</button>
              {selectedUser.id === currentUser?.id && <p className="mt-2 text-sm text-body">{t('adminUsers.selfAccountBlocked')}</p>}
              {!selectedUser.isActive && <p className="mt-2 text-sm text-body">{t('adminUsers.inactiveAccess')}</p>}
            </div>
            {access.loading && !selectedAccess && <RowsSkeleton className="mt-4" label={t('adminUsers.loadingAccess')} heading={false} rows={2} />}
            {access.error && !selectedAccess && <ErrorNotice className="mt-4" error={access.error} operation="AdminUserAccess" title={t('adminUsers.accessFailed')} onRetry={() => void access.refetch()} />}
            {selectedAccess && <div className="mt-4 flex flex-col gap-5">
              {selectedAccess.degraded && <p className="notice notice-warning" role="status">{t('adminUsers.degraded')}</p>}
              <div>
                <label htmlFor="role-choice" className="mb-2 block text-sm font-medium">{t('adminUsers.role')}</label>
                <div className="flex flex-wrap gap-2"><select id="role-choice" className="form-control min-w-48 flex-1" value={chosenRole ?? ''} disabled={saving || accessLocked || roles.loading || selectedUser.id === currentUser?.id} onChange={event => setRoleDraft({ userId: selectedUser.id, role: event.target.value as UserRole })}>
                  {(roles.data?.roles ?? []).map(role => <option key={role.name} value={role.name}>{t(`roles.${role.name}`)}</option>)}
                </select><button className="btn-primary" type="button" disabled={saving || accessLocked || selectedUser.id === currentUser?.id || chosenRole === currentRole || !chosenRole} onClick={() => chosenRole && setPendingAction({ userId: selectedUser.id, kind: 'role', role: chosenRole })}>{t('adminUsers.saveRole')}</button></div>
                {selectedUser.id === currentUser?.id && <p className="mt-2 text-sm text-body">{t('adminUsers.selfRoleBlocked')}</p>}
                {currentRoleInfo && <div className="mt-3 rounded-2xl bg-canvas-softer p-3"><p className="text-sm font-medium">{t('adminUsers.roleDetails', { count: currentRoleInfo.userCount })}</p>{currentRoleInfo.description && <p className="mt-1 text-sm text-body">{currentRoleInfo.description}</p>}<p className="mt-2 text-sm font-medium">{t('adminUsers.effectivePermissions')}</p><ul className="mt-1 grid gap-1 text-sm sm:grid-cols-2">{currentRoleInfo.effectivePermissions.map(permission => <li key={permission} className="break-words">{permission}</li>)}</ul></div>}
              </div>
              <div>
                <h3 className="font-bold">{t('adminUsers.storesTitle')}</h3><p className="mt-1 text-sm text-body">{t('adminUsers.storesDescription')}</p>
                {selectedAccess.stores.length === 0 ? <p className="mt-3 rounded-lg bg-canvas-softer p-3 text-sm text-body">{t('adminUsers.noStores')}</p> : <ul className="mt-3 divide-y divide-line rounded-2xl border border-line">{selectedAccess.stores.map(store => <li key={store.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"><span><strong>{store.name}</strong><span className="block text-sm text-body">{store.address?.street ? `${store.address.street}, ${store.address.city}` : t('adminUsers.addressUnavailable')}{!store.isActive ? ` · ${t('adminUsers.inactive')}` : ''}</span></span><button className="btn-text text-negative" type="button" disabled={saving || accessLocked || selectedUser.id === currentUser?.id} onClick={() => setPendingAction({ userId: selectedUser.id, kind: 'removeStore', storeId: store.id })}>{t('adminUsers.removeStore')}</button></li>)}</ul>}
                <div className="mt-3 flex flex-wrap gap-2"><select aria-label={t('adminUsers.addStore')} className="form-control min-w-48 flex-1" value={storeDraft} onChange={event => setStoreDraft(event.target.value)} disabled={saving || accessLocked || selectedUser.id === currentUser?.id || unassignedStores.length === 0}><option value="">{t('adminUsers.chooseStore')}</option>{unassignedStores.map(store => <option key={store.id} value={store.id}>{store.name}{store.isActive ? '' : ` · ${t('adminUsers.inactive')}`}</option>)}</select><button className="btn-secondary" type="button" disabled={saving || accessLocked || selectedUser.id === currentUser?.id || !storeDraft} onClick={() => setPendingAction({ userId: selectedUser.id, kind: 'addStore', storeId: storeDraft })}>{t('adminUsers.addStore')}</button></div>
                {selectedUser.id === currentUser?.id && <p className="mt-2 text-sm text-body">{t('adminUsers.selfStoreBlocked')}</p>}
              </div>
            </div>}
          </>}
        </section>
      </div>

      {pendingAction && selectedUser && (
        <ConfirmDialog
          {...confirmation(pendingAction)}
          cancelLabel={t('common.cancel')}
          busy={saving}
          onCancel={() => setPendingAction(null)}
          onConfirm={() => void confirmAction()}
        />
      )}
    </div>
  )
}

export default AdminUsersPage
