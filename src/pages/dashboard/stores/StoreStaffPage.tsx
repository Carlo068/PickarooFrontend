import { useMutation, useQuery } from '@apollo/client/react'
import { useMemo, useState } from 'react'
import type { FocusEvent, FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../../auth/useAuth'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import { EmptyState } from '../../../components/EmptyState'
import { ErrorNotice } from '../../../components/ErrorNotice'
import { RowsSkeleton } from '../../../components/Skeleton'
import { validatesOnBlur } from '../../../forms/blur'
import { TextField } from '../../../forms/TextField'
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
  const [failure, setFailure] = useState<{ error: unknown } | null>(null)
  const [dialogError, setDialogError] = useState('')
  const [emailError, setEmailError] = useState('')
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

  function validateEmail() {
    if (!email.trim()) return t('storeStaff.emailRequired')
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? '' : t('errors.INVALID_EMAIL')
  }

  function ask(action: PendingAction) {
    setDialogError('')
    setPending(action)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!storeId) return
    const problem = validateEmail()
    setEmailError(problem)
    if (problem) {
      document.getElementById('store-staff-email')?.focus()
      return
    }
    setFailure(null)
    setNotice('')
    try {
      await assignMember({ variables: { email: email.trim().toLowerCase(), storeId, role } })
      setEmail('')
      setNotice(t('storeStaff.added'))
      if (offset !== 0) updatePagination({ offset: 0 })
      else await reload()
    } catch (reason) {
      setFailure({ error: reason })
    }
  }

  async function confirmAction() {
    if (!pending || !storeId) return
    setFailure(null)
    setDialogError('')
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
      setDialogError(errorMessage(reason))
    }
  }

  function changePage(nextOffset: number) {
    updatePagination({ offset: Math.max(0, nextOffset), search: '' })
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <header>
        <p className="text-sm font-medium text-text">{t('storeStaff.kicker')}</p>
        <h1 className="page-title mt-1">{t('storeStaff.title')}</h1>
        <p className="mt-2 max-w-3xl text-sm text-body">{t('storeStaff.description')}</p>
      </header>

      {failure && <ErrorNotice error={failure.error} operation="AssignStoreStaffByEmail" />}
      {notice && <p className="notice notice-positive" role="status">{notice}</p>}

      {storesLoading ? (
        <RowsSkeleton label={t('storeStaff.loadingStores')} heading={false} />
      ) : !storeId ? (
        <EmptyState
          level="h2"
          title={stores.length === 0 && !access?.permissions.includes('scope:all_stores') ? t('storeStaff.noStoresTitle') : t('storeStaff.selectStoreTitle')}
          text={stores.length === 0 && !access?.permissions.includes('scope:all_stores') ? t('storeStaff.noStoresText') : t('storeStaff.selectStoreText')}
        />
      ) : (
        <>
          <section className="rounded-2xl border border-line bg-canvas p-4 sm:p-6" aria-labelledby="store-staff-add-heading">
            <div className="mb-4">
              <p className="text-sm font-medium text-body">{store?.name}</p>
              <h2 id="store-staff-add-heading" className="mt-1 text-title-small font-bold">{t('storeStaff.addTitle')}</h2>
              <p className="mt-1 max-w-3xl text-sm text-body">{t('storeStaff.addDescription')}</p>
            </div>
            <form className="grid gap-4 sm:grid-cols-[minmax(14rem,1fr)_minmax(10rem,0.55fr)_auto] sm:items-start" noValidate onSubmit={submit}>
              <TextField
                id="store-staff-email"
                label={t('storeStaff.email')}
                error={emailError}
                type="email"
                autoComplete="email"
                maxLength={320}
                required
                value={email}
                placeholder={t('storeStaff.emailPlaceholder')}
                onChange={event => { setEmail(event.target.value); setEmailError('') }}
                onBlur={(event: FocusEvent) => { if (validatesOnBlur(event)) setEmailError(validateEmail()) }}
              />
              <label className="grid gap-2 text-sm font-medium">
                {t('storeStaff.role')}
                <select className="form-control" value={role} onChange={event => setRole(event.target.value as UserRole)}>
                  {STAFF_ROLES.map(value => <option key={value} value={value}>{t(`roles.${value}`)}</option>)}
                </select>
              </label>
              <button className="btn-primary sm:mt-7" type="submit" disabled={saving}>
                {saving ? t('storeStaff.saving') : t('storeStaff.addButton')}
              </button>
            </form>
            <p className="mt-3 text-sm text-body">{t('storeStaff.sessionHint')}</p>
          </section>

          <section className="rounded-2xl border border-line bg-canvas p-4 sm:p-6" aria-labelledby="store-staff-list-heading">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div><h2 id="store-staff-list-heading" className="text-title-small font-bold">{t('storeStaff.listTitle')}</h2><p className="mt-1 text-sm text-body">{t('storeStaff.listDescription')}</p></div>
              <label className="grid w-full gap-2 text-sm font-medium sm:w-64">
                {t('storeStaff.search')}
                <input className="form-control" type="search" value={search} onChange={event => updatePagination({ search: event.target.value })} placeholder={t('storeStaff.searchPlaceholder')} />
              </label>
            </div>
            {staff.loading && !staff.data ? <RowsSkeleton label={t('storeStaff.loading')} heading={false} /> : staff.error && !staff.data ? (
              <ErrorNotice error={staff.error} operation="StoreStaff" onRetry={() => void reload()} />
            ) : visibleMembers.length === 0 ? (
              <EmptyState title={search ? t('storeStaff.noResultsTitle') : t('storeStaff.emptyTitle')} text={search ? t('storeStaff.noResultsText') : t('storeStaff.emptyText')}>
                {search && <button className="btn-secondary" type="button" onClick={() => updatePagination({ search: '' })}>{t('storeStaff.clearSearch')}</button>}
                {(hasMore || offset > 0) && <div className="flex justify-center gap-2">
                  <button className="btn-secondary" type="button" disabled={!offset || staff.loading} onClick={() => changePage(offset - PAGE_SIZE)}>{t('storeStaff.previous')}</button>
                  <button className="btn-secondary" type="button" disabled={!hasMore || staff.loading} onClick={() => changePage(offset + PAGE_SIZE)}>{t('storeStaff.next')}</button>
                </div>}
              </EmptyState>
            ) : (
              <>
                {staff.error && <div className="notice notice-warning mb-4" role="alert"><p>{t('storeStaff.staleData')}</p><button className="btn-text" type="button" onClick={() => void reload()}>{t('common.retry')}</button></div>}
                <ul className="divide-y divide-line rounded-2xl border border-line" aria-label={t('storeStaff.listTitle')}>
                  {visibleMembers.map(member => <StaffRow key={`${member.id}:${member.role}`} member={member} saving={saving} isSelf={member.id === user?.id} onChangeRole={nextRole => ask({ kind: 'role', member, role: nextRole })} onRemove={() => ask({ kind: 'remove', member })} />)}
                </ul>
                <div className="mt-4 flex items-center justify-between gap-3 ">
                  <span className="text-sm text-body">{t('storeStaff.page', { page: Math.floor(offset / PAGE_SIZE) + 1 })}</span>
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

      {pending && (
        <ConfirmDialog
          title={pending.kind === 'role'
            ? t('storeStaff.confirmRoleTitle', { name: pending.member.name, role: t(`roles.${pending.role}`) })
            : t('storeStaff.confirmRemoveTitle', { name: pending.member.name, store: store?.name ?? '' })}
          text={t(pending.kind === 'role' ? 'storeStaff.confirmRoleText' : 'storeStaff.confirmRemoveHint')}
          confirmLabel={t(pending.kind === 'role' ? 'storeStaff.saveRole' : 'storeStaff.remove')}
          cancelLabel={t('common.cancel')}
          danger={pending.kind === 'remove'}
          busy={saving}
          error={dialogError || undefined}
          onCancel={() => setPending(null)}
          onConfirm={() => void confirmAction()}
        />
      )}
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
    <li className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
      <div className="min-w-0">
        <h3 className="font-bold break-words">{member.name}</h3>
        <p className="text-sm break-words text-body">{member.email}</p>
        {!member.isActive && <span className="badge badge-warning mt-1">{t('storeStaff.inactive')}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`staff-role-${member.id}`}>{t('storeStaff.roleFor', { name: member.name })}</label>
        <select id={`staff-role-${member.id}`} className="form-control w-auto min-w-40" value={role} onChange={event => setRole(event.target.value as UserRole)} disabled={saving || !member.isActive || isSelf}>
          {STAFF_ROLES.map(value => <option key={value} value={value}>{t(`roles.${value}`)}</option>)}
        </select>
        <button className="btn-secondary" type="button" disabled={saving || !member.isActive || isSelf || role === member.role} onClick={() => onChangeRole(role)}>{t('storeStaff.saveRole')}</button>
        <button className="btn-text px-3 text-negative" type="button" disabled={saving || isSelf} onClick={onRemove}>{t('storeStaff.remove')}</button>
      </div>
    </li>
  )
}

export default StoreStaffPage

const EMPTY_STAFF: StaffMember[] = []
