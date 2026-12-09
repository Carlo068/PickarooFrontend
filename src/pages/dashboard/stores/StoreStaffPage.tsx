import { useMutation, useQuery } from '@apollo/client/react'
import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../../auth/useAuth'
import type { UserRole } from '../../../gql/graphql'
import { errorMessage } from '../../../graphql/errors'
import {
  AssignStoreStaffByEmailMutation,
  AssignStoreStaffRoleMutation,
  RemoveStoreStaffMutation,
  StoreStaffQuery,
} from '../../../graphql/operations'
import type { StoreStaffQuery as StoreStaffResult } from '../../../gql/graphql'
import { useDocumentTitle } from '../../../i18n/useDocumentTitle'
import { useCurrentStore } from '../../../dashboard/useCurrentStore'
import StoreInvitationsSection from './StoreInvitationsSection'

const PAGE_SIZE = 100
const STAFF_ROLES: UserRole[] = ['STAFF', 'DELIVERY', 'MANAGER']
type StaffMember = StoreStaffResult['storeStaff'][number]
type PendingAction =
  | { kind: 'role'; member: StaffMember; role: UserRole }
  | { kind: 'remove'; member: StaffMember }

function StoreStaffPage() {
  const { t } = useTranslation()
  const { access, user } = useAuth()
  const { stores, scope, store, loading: storesLoading } = useCurrentStore()
  const storeId = scope.kind === 'store' ? scope.id : undefined
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<UserRole>('STAFF')
  const [pagination, setPagination] = useState({ storeId, search: '', offset: 0 })
  const offset = pagination.storeId === storeId ? pagination.offset : 0
  const search = pagination.storeId === storeId ? pagination.search : ''
  const [pending, setPending] = useState<PendingAction | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  useDocumentTitle('menu.personal')

  const staff = useQuery(StoreStaffQuery, {
    variables: { storeId: storeId ?? '', limit: PAGE_SIZE, offset },
    skip: !storeId,
    fetchPolicy: 'cache-and-network',
    notifyOnNetworkStatusChange: true,
  })
  const [assignMember, assignState] = useMutation(AssignStoreStaffByEmailMutation)
  const [changeRole, roleState] = useMutation(AssignStoreStaffRoleMutation)
  const [removeMember, removeState] = useMutation(RemoveStoreStaffMutation)
  const saving = assignState.loading || roleState.loading || removeState.loading
  const members = staff.data?.storeStaff ?? EMPTY_STAFF
  const visibleMembers = useMemo(() => {
    const term = search.trim().toLocaleLowerCase()
    if (!term) return members
    return members.filter(member => `${member.name} ${member.email}`.toLocaleLowerCase().includes(term))
  }, [members, search])
  const hasMore = members.length === PAGE_SIZE

  function updatePagination(next: Partial<Pick<typeof pagination, 'search' | 'offset'>>) {
    setPagination(current => ({ storeId, search: storeId === current.storeId ? current.search : '', offset: storeId === current.storeId ? current.offset : 0, ...next }))
  }

  async function reload() {
    if (storeId) await staff.refetch({ storeId, limit: PAGE_SIZE, offset })
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!storeId) return
    setError('')
    setNotice('')
    try {
      await assignMember({ variables: { email: email.trim().toLowerCase(), storeId, role } })
      setEmail('')
      setNotice(t('storeStaff.added'))
      if (offset !== 0) updatePagination({ offset: 0 })
      else await reload()
    } catch (reason) {
      setError(errorMessage(reason))
    }
  }

  async function confirmAction() {
    if (!pending || !storeId) return
    setError('')
    setNotice('')
    try {
      if (pending.kind === 'role') {
        await changeRole({ variables: { userId: pending.member.id, storeId, role: pending.role } })
        setNotice(t('storeStaff.roleUpdated', { name: pending.member.name }))
      } else {
        await removeMember({ variables: { userId: pending.member.id, storeId } })
        setNotice(t('storeStaff.removed', { name: pending.member.name }))
      }
      setPending(null)
      await reload()
    } catch (reason) {
      setError(errorMessage(reason))
    }
  }

  function changePage(nextOffset: number) {
    updatePagination({ offset: Math.max(0, nextOffset), search: '' })
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-(--pickaroo-coral)">{t('storeStaff.kicker')}</p>
        <h1 className="mt-1 text-2xl font-bold">{t('storeStaff.title')}</h1>
        <p className="mt-2 max-w-3xl text-sm text-(--pickaroo-muted)">{t('storeStaff.description')}</p>
      </header>

      {error && <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900" role="alert">{error}</p>}
      {notice && <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900" role="status">{notice}</p>}

      {storesLoading ? (
        <p className="state-box" role="status">{t('storeStaff.loadingStores')}</p>
      ) : !storeId ? (
        <section className="state-box" aria-labelledby="store-staff-select-branch">
          <h2 id="store-staff-select-branch" className="font-semibold">{stores.length === 0 && !access?.permissions.includes('scope:all_stores') ? t('storeStaff.noStoresTitle') : t('storeStaff.selectStoreTitle')}</h2>
          <p className="mt-1">{stores.length === 0 && !access?.permissions.includes('scope:all_stores') ? t('storeStaff.noStoresText') : t('storeStaff.selectStoreText')}</p>
        </section>
      ) : (
        <>
          <section className="rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4 sm:p-6" aria-labelledby="store-staff-add-heading">
            <div className="mb-4">
              <p className="text-xs font-bold uppercase tracking-wide text-(--pickaroo-muted)">{store?.name}</p>
              <h2 id="store-staff-add-heading" className="mt-1 text-lg font-bold">{t('storeStaff.addTitle')}</h2>
              <p className="mt-1 max-w-3xl text-sm text-(--pickaroo-muted)">{t('storeStaff.addDescription')}</p>
            </div>
            <form className="grid gap-4 sm:grid-cols-[minmax(14rem,1fr)_minmax(10rem,0.55fr)_auto] sm:items-end" onSubmit={submit}>
              <label className="flex flex-col gap-1 text-sm font-medium">
                {t('storeStaff.email')}
                <input className="form-control" type="email" autoComplete="email" maxLength={320} required value={email} onChange={event => setEmail(event.target.value)} placeholder={t('storeStaff.emailPlaceholder')} />
              </label>
              <label className="flex flex-col gap-1 text-sm font-medium">
                {t('storeStaff.role')}
                <select className="form-control" value={role} onChange={event => setRole(event.target.value as UserRole)}>
                  {STAFF_ROLES.map(value => <option key={value} value={value}>{t(`roles.${value}`)}</option>)}
                </select>
              </label>
              <button className="btn-brand min-h-11 disabled:opacity-60" type="submit" disabled={saving || !email.trim()}>
                {saving ? t('storeStaff.saving') : t('storeStaff.addButton')}
              </button>
            </form>
            <p className="mt-3 text-xs text-(--pickaroo-muted)">{t('storeStaff.sessionHint')}</p>
          </section>

          <section className="rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4 sm:p-6" aria-labelledby="store-staff-list-heading">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div><h2 id="store-staff-list-heading" className="text-lg font-bold">{t('storeStaff.listTitle')}</h2><p className="mt-1 text-sm text-(--pickaroo-muted)">{t('storeStaff.listDescription')}</p></div>
              <label className="flex flex-col gap-1 text-sm font-medium">
                {t('storeStaff.search')}
                <input className="form-control min-w-56" type="search" value={search} onChange={event => updatePagination({ search: event.target.value })} placeholder={t('storeStaff.searchPlaceholder')} />
              </label>
            </div>
            {staff.loading && !staff.data ? <p className="py-8 text-sm text-(--pickaroo-muted)" role="status">{t('storeStaff.loading')}</p> : staff.error && !staff.data ? (
              <div className="state-box" role="alert"><p>{errorMessage(staff.error)}</p><button className="mt-2 font-semibold underline" type="button" onClick={() => void reload()}>{t('storeStaff.retry')}</button></div>
            ) : visibleMembers.length === 0 ? (
              <div className="rounded-xl bg-(--pickaroo-page) p-8 text-center">
                <svg className="mx-auto h-10 w-10 text-(--pickaroo-muted)" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="9" cy="8" r="3.25"/><path d="M3 20v-1.4a5.6 5.6 0 0 1 5.6-5.6h.8a5.6 5.6 0 0 1 5.6 5.6V20M17 8h4M19 6v4" strokeLinecap="round"/></svg>
                <h3 className="mt-3 font-semibold">{search ? t('storeStaff.noResultsTitle') : t('storeStaff.emptyTitle')}</h3>
                <p className="mt-1 text-sm text-(--pickaroo-muted)">{search ? t('storeStaff.noResultsText') : t('storeStaff.emptyText')}</p>
                {(hasMore || offset > 0) && <div className="mt-5 flex justify-center gap-2">
                  <button className="btn-secondary" type="button" disabled={!offset || staff.loading} onClick={() => changePage(offset - PAGE_SIZE)}>{t('storeStaff.previous')}</button>
                  <button className="btn-secondary" type="button" disabled={!hasMore || staff.loading} onClick={() => changePage(offset + PAGE_SIZE)}>{t('storeStaff.next')}</button>
                </div>}
              </div>
            ) : (
              <>
                {staff.error && <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950" role="alert"><p>{t('storeStaff.staleData')}</p><button className="mt-2 font-semibold underline" type="button" onClick={() => void reload()}>{t('storeStaff.retry')}</button></div>}
                <ul className="flex flex-col gap-3" aria-label={t('storeStaff.listTitle')}>
                  {visibleMembers.map(member => <StaffRow key={`${member.id}:${member.role}`} member={member} saving={saving} isSelf={member.id === user?.id} onChangeRole={nextRole => setPending({ kind: 'role', member, role: nextRole })} onRemove={() => setPending({ kind: 'remove', member })} />)}
                </ul>
                <div className="mt-4 flex items-center justify-between gap-3 border-t border-(--pickaroo-border) pt-4">
                  <span className="text-sm text-(--pickaroo-muted)">{t('storeStaff.page', { page: Math.floor(offset / PAGE_SIZE) + 1 })}</span>
                  <div className="flex gap-2">
                    <button className="btn-secondary" type="button" disabled={!offset || staff.loading} onClick={() => changePage(offset - PAGE_SIZE)}>{t('storeStaff.previous')}</button>
                    <button className="btn-secondary" type="button" disabled={!hasMore || staff.loading} onClick={() => changePage(offset + PAGE_SIZE)}>{t('storeStaff.next')}</button>
                  </div>
                </div>
              </>
            )}
          </section>

          <StoreInvitationsSection key={storeId} storeId={storeId} />
        </>
      )}

      {pending && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !saving) setPending(null) }}>
        <section className="w-full max-w-lg rounded-2xl bg-(--pickaroo-panel) p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="store-staff-confirm-title" aria-describedby="store-staff-confirm-description">
          <h2 id="store-staff-confirm-title" className="text-xl font-bold">{t('storeStaff.confirmTitle')}</h2>
          <p id="store-staff-confirm-description" className="mt-3 text-sm text-(--pickaroo-muted)">{t('storeStaff.confirmText', { name: pending.member.name, store: store?.name ?? '' })}</p>
          {pending.kind === 'role' && <p className="mt-2 text-sm">{t('storeStaff.confirmRole', { role: t(`roles.${pending.role}`) })}</p>}
          {pending.kind === 'remove' && <p className="mt-2 text-sm">{t('storeStaff.confirmRemoveHint')}</p>}
          <div className="mt-6 flex justify-end gap-3">
            <button className="btn-secondary" type="button" disabled={saving} onClick={() => setPending(null)}>{t('storeStaff.cancel')}</button>
            <button className={pending.kind === 'remove' ? 'min-h-10 rounded-lg bg-red-700 px-4 py-2 font-semibold text-white disabled:opacity-50' : 'btn-brand'} type="button" disabled={saving} onClick={() => void confirmAction()}>{saving ? t('storeStaff.saving') : t('storeStaff.confirm')}</button>
          </div>
        </section>
      </div>}
    </div>
  )
}

function StaffRow({ member, saving, isSelf, onChangeRole, onRemove }: {
  member: StaffMember
  saving: boolean
  isSelf: boolean
  onChangeRole: (role: UserRole) => void
  onRemove: () => void
}) {
  const { t } = useTranslation()
  const [role, setRole] = useState<UserRole>(member.role)
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-(--pickaroo-border) p-4 md:flex-row md:items-center md:justify-between">
      <div className="min-w-0">
        <h3 className="truncate font-semibold">{member.name}</h3>
        <p className="truncate text-sm text-(--pickaroo-muted)">{member.email}</p>
        {!member.isActive && <span className="mt-1 inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">{t('storeStaff.inactive')}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`staff-role-${member.id}`}>{t('storeStaff.roleFor', { name: member.name })}</label>
        <select id={`staff-role-${member.id}`} className="form-control min-w-40" value={role} onChange={event => setRole(event.target.value as UserRole)} disabled={saving || !member.isActive || isSelf}>
          {STAFF_ROLES.map(value => <option key={value} value={value}>{t(`roles.${value}`)}</option>)}
        </select>
        <button className="btn-secondary" type="button" disabled={saving || !member.isActive || isSelf || role === member.role} onClick={() => onChangeRole(role)}>{t('storeStaff.saveRole')}</button>
        <button className="min-h-10 rounded-lg px-3 py-2 text-sm font-semibold text-red-700 underline disabled:opacity-50" type="button" disabled={saving || isSelf} onClick={onRemove}>{t('storeStaff.remove')}</button>
      </div>
    </li>
  )
}

export default StoreStaffPage

const EMPTY_STAFF: StaffMember[] = []
