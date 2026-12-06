import { useMutation, useQuery } from '@apollo/client/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { UserRole } from '../../../gql/graphql'
import { useAuth } from '../../../auth/useAuth'
import { errorMessage } from '../../../graphql/errors'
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

function AdminUsersPage() {
  const { t, i18n } = useTranslation()
  const { user: currentUser } = useAuth()
  const [offset, setOffset] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [roleDraft, setRoleDraft] = useState<{ userId: string; role: UserRole } | null>(null)
  const [storeDraft, setStoreDraft] = useState('')
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)
  const [error, setError] = useState('')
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
      setError(t('adminUsers.staleAction'))
      return
    }
    setError('')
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
      setError(errorMessage(reason))
    }
  }

  const formatDate = (date: string) => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' }).format(new Date(date))

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-(--pickaroo-coral)">{t('adminUsers.kicker')}</p>
        <h1 className="mt-1 text-2xl font-bold">{t('adminUsers.title')}</h1>
        <p className="mt-2 max-w-3xl text-sm text-(--pickaroo-muted)">{t('adminUsers.description')}</p>
      </header>

      {error && <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900" role="alert">{error}</p>}
      {notice && <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900" role="status">{notice}</p>}

      <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(360px,.9fr)]">
        <section className="min-w-0 rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4 sm:p-6" aria-labelledby="users-heading">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div><h2 id="users-heading" className="text-lg font-bold">{t('adminUsers.directory')}</h2><p className="mt-1 text-sm text-(--pickaroo-muted)">{t('adminUsers.directoryDescription')}</p></div>
            <span className="rounded-full bg-(--pickaroo-page) px-3 py-1 text-sm">{t('adminUsers.page', { page: Math.floor(offset / PAGE_SIZE) + 1 })}</span>
          </div>
          {users.loading && !users.data && <p role="status" className="py-8 text-center text-(--pickaroo-muted)">{t('adminUsers.loading')}</p>}
          {users.error && !users.data && <div className="state-box" role="alert"><p>{t('adminUsers.loadFailed')}</p><button className="font-semibold underline" type="button" onClick={() => void users.refetch()}>{t('adminUsers.retry')}</button></div>}
          {users.data && rows.length === 0 && <div className="state-box"><strong>{t('adminUsers.emptyTitle')}</strong><p>{t('adminUsers.emptyText')}</p></div>}
          {rows.length > 0 && <div className="overflow-x-auto rounded-xl border border-(--pickaroo-border)">
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead><tr className="border-b border-(--pickaroo-border) bg-(--pickaroo-page)"><th className="p-3">{t('adminUsers.user')}</th><th className="p-3">{t('adminUsers.role')}</th><th className="p-3">{t('adminUsers.created')}</th></tr></thead>
              <tbody>{rows.map(item => <tr key={item.id} className={`border-b border-(--pickaroo-border) last:border-0 ${selectedId === item.id ? 'bg-(--pickaroo-page)' : ''}`}>
                <td className="p-3"><button type="button" className="text-left font-semibold underline decoration-transparent underline-offset-4 hover:decoration-current disabled:opacity-60" aria-label={t('adminUsers.selectUser', { name: item.name, email: item.email })} aria-pressed={selectedId === item.id} disabled={saving || !!pendingAction} onClick={() => { setSelectedId(item.id); setRoleDraft(null); setError(''); setNotice('') }}>{item.name}<span className="block font-normal text-(--pickaroo-muted)">{item.email}</span></button></td>
                <td className="p-3">{t(`roles.${item.role}`)}</td><td className="p-3">{formatDate(item.createdAt)}</td>
              </tr>)}</tbody>
            </table>
          </div>}
          {users.error && users.data && <p className="mt-3 text-sm text-amber-800" role="status">{t('adminUsers.staleData')}</p>}
          <div className="mt-4 flex justify-between gap-3">
            <button className="rounded-lg border border-(--pickaroo-border) px-4 py-2 font-semibold disabled:opacity-50" type="button" disabled={offset === 0 || users.loading || saving || !!pendingAction} onClick={() => setOffset(value => Math.max(0, value - PAGE_SIZE))}>{t('adminUsers.previous')}</button>
            <button className="rounded-lg border border-(--pickaroo-border) px-4 py-2 font-semibold disabled:opacity-50" type="button" disabled={!hasNextPage || users.loading || saving || !!pendingAction} onClick={() => { setOffset(value => value + PAGE_SIZE); setSelectedId(null) }}>{t('adminUsers.next')}</button>
          </div>
        </section>

        <section className="min-w-0 rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4 sm:p-6" aria-labelledby="access-heading">
          <h2 id="access-heading" className="text-lg font-bold">{t('adminUsers.accessTitle')}</h2>
          {!selectedUser && <div className="state-box mt-4"><strong>{t('adminUsers.selectTitle')}</strong><p>{t('adminUsers.selectText')}</p></div>}
          {selectedUser && <>
            <div className="mt-4 border-b border-(--pickaroo-border) pb-4"><h3 className="font-bold">{selectedUser.name}</h3><p className="text-sm text-(--pickaroo-muted)">{selectedUser.email}</p><p className="mt-1 text-xs text-(--pickaroo-muted)">{selectedUser.isActive ? t('adminUsers.active') : t('adminUsers.inactive')}</p>
              <button className={`mt-3 rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50 ${selectedUser.isActive ? 'border-red-300 text-red-800' : 'border-emerald-300 text-emerald-800'}`} type="button" disabled={saving || selectedUser.id === currentUser?.id} onClick={() => setPendingAction({ userId: selectedUser.id, kind: 'account', active: !selectedUser.isActive })}>{t(selectedUser.isActive ? 'adminUsers.deactivateAccount' : 'adminUsers.reactivateAccount')}</button>
              {selectedUser.id === currentUser?.id && <p className="mt-2 text-xs text-(--pickaroo-muted)">{t('adminUsers.selfAccountBlocked')}</p>}
              {!selectedUser.isActive && <p className="mt-2 text-xs text-(--pickaroo-muted)">{t('adminUsers.inactiveAccess')}</p>}
            </div>
            {access.loading && !selectedAccess && <p role="status" className="py-5 text-sm text-(--pickaroo-muted)">{t('adminUsers.loadingAccess')}</p>}
            {access.error && !selectedAccess && <div className="state-box mt-4" role="alert"><p>{t('adminUsers.accessFailed')}</p><button className="font-semibold underline" type="button" onClick={() => void access.refetch()}>{t('adminUsers.retry')}</button></div>}
            {selectedAccess && <div className="mt-4 flex flex-col gap-5">
              {selectedAccess.degraded && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900" role="status">{t('adminUsers.degraded')}</p>}
              <div>
                <label htmlFor="role-choice" className="mb-2 block text-sm font-semibold">{t('adminUsers.role')}</label>
                <div className="flex flex-wrap gap-2"><select id="role-choice" className="form-control min-w-48 flex-1" value={chosenRole ?? ''} disabled={saving || accessLocked || roles.loading || selectedUser.id === currentUser?.id} onChange={event => setRoleDraft({ userId: selectedUser.id, role: event.target.value as UserRole })}>
                  {(roles.data?.roles ?? []).map(role => <option key={role.name} value={role.name}>{t(`roles.${role.name}`)}</option>)}
                </select><button className="rounded-lg bg-(--pickaroo-coral) px-4 py-2 font-semibold text-white disabled:opacity-50" type="button" disabled={saving || accessLocked || selectedUser.id === currentUser?.id || chosenRole === currentRole || !chosenRole} onClick={() => chosenRole && setPendingAction({ userId: selectedUser.id, kind: 'role', role: chosenRole })}>{t('adminUsers.saveRole')}</button></div>
                {selectedUser.id === currentUser?.id && <p className="mt-2 text-xs text-(--pickaroo-muted)">{t('adminUsers.selfRoleBlocked')}</p>}
                {currentRoleInfo && <div className="mt-3 rounded-xl bg-(--pickaroo-page) p-3"><p className="text-sm font-semibold">{t('adminUsers.roleDetails', { count: currentRoleInfo.userCount })}</p>{currentRoleInfo.description && <p className="mt-1 text-sm text-(--pickaroo-muted)">{currentRoleInfo.description}</p>}<p className="mt-2 text-xs font-semibold">{t('adminUsers.effectivePermissions')}</p><ul className="mt-1 flex flex-wrap gap-1.5">{currentRoleInfo.effectivePermissions.map(permission => <li key={permission} className="rounded-full border border-(--pickaroo-border) px-2 py-1 text-xs">{permission}</li>)}</ul></div>}
              </div>
              <div>
                <h3 className="font-semibold">{t('adminUsers.storesTitle')}</h3><p className="mt-1 text-xs text-(--pickaroo-muted)">{t('adminUsers.storesDescription')}</p>
                {selectedAccess.stores.length === 0 ? <p className="mt-3 rounded-lg bg-(--pickaroo-page) p-3 text-sm text-(--pickaroo-muted)">{t('adminUsers.noStores')}</p> : <ul className="mt-3 flex flex-col gap-2">{selectedAccess.stores.map(store => <li key={store.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-(--pickaroo-border) p-3"><span><strong>{store.name}</strong><small className="block text-(--pickaroo-muted)">{store.address?.street ? `${store.address.street}, ${store.address.city}` : t('adminUsers.addressUnavailable')}{!store.isActive ? ` · ${t('adminUsers.inactive')}` : ''}</small></span><button className="font-semibold text-red-700 underline disabled:opacity-50" type="button" disabled={saving || accessLocked || selectedUser.id === currentUser?.id} onClick={() => setPendingAction({ userId: selectedUser.id, kind: 'removeStore', storeId: store.id })}>{t('adminUsers.removeStore')}</button></li>)}</ul>}
                <div className="mt-3 flex flex-wrap gap-2"><select aria-label={t('adminUsers.addStore')} className="form-control min-w-48 flex-1" value={storeDraft} onChange={event => setStoreDraft(event.target.value)} disabled={saving || accessLocked || selectedUser.id === currentUser?.id || unassignedStores.length === 0}><option value="">{t('adminUsers.chooseStore')}</option>{unassignedStores.map(store => <option key={store.id} value={store.id}>{store.name}{store.isActive ? '' : ` · ${t('adminUsers.inactive')}`}</option>)}</select><button className="rounded-lg border border-(--pickaroo-border) px-4 py-2 font-semibold disabled:opacity-50" type="button" disabled={saving || accessLocked || selectedUser.id === currentUser?.id || !storeDraft} onClick={() => setPendingAction({ userId: selectedUser.id, kind: 'addStore', storeId: storeDraft })}>{t('adminUsers.addStore')}</button></div>
                {selectedUser.id === currentUser?.id && <p className="mt-2 text-xs text-(--pickaroo-muted)">{t('adminUsers.selfStoreBlocked')}</p>}
              </div>
            </div>}
          </>}
        </section>
      </div>

      {pendingAction && selectedUser && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !saving) setPendingAction(null) }}>
        <section className="w-full max-w-lg rounded-2xl bg-(--pickaroo-panel) p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="access-confirm-title" aria-describedby="access-confirm-description">
          <h2 id="access-confirm-title" className="text-xl font-bold">{t('adminUsers.confirmTitle')}</h2>
          <p id="access-confirm-description" className="mt-3 text-sm text-(--pickaroo-muted)">{t('adminUsers.sessionWarning', { name: selectedUser.name })}</p>
          {pendingAction.kind === 'role' && <p className="mt-2 text-sm">{t('adminUsers.confirmRole', { role: t(`roles.${pendingAction.role}`) })}</p>}
          {pendingAction.kind === 'account' && <p className="mt-2 text-sm">{t(pendingAction.active ? 'adminUsers.confirmReactivateAccount' : 'adminUsers.confirmDeactivateAccount')}</p>}
          {(pendingAction.kind === 'addStore' || pendingAction.kind === 'removeStore') && <p className="mt-2 text-sm">{t(pendingAction.kind === 'addStore' ? 'adminUsers.confirmAddStore' : 'adminUsers.confirmRemoveStore', { store: availableStores.find(store => store.id === pendingAction.storeId)?.name ?? '' })}</p>}
          <div className="mt-6 flex justify-end gap-3"><button className="rounded-lg border border-(--pickaroo-border) px-4 py-2 font-semibold" type="button" disabled={saving} onClick={() => setPendingAction(null)}>{t('adminUsers.cancel')}</button><button className="rounded-lg bg-(--pickaroo-coral) px-4 py-2 font-semibold text-white disabled:opacity-50" type="button" disabled={saving} onClick={() => void confirmAction()}>{saving ? t('adminUsers.saving') : t('adminUsers.confirm')}</button></div>
        </section>
      </div>}
    </div>
  )
}

export default AdminUsersPage
