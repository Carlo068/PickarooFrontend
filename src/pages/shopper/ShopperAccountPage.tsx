import { useApolloClient, useQuery } from '@apollo/client/react'
import { useState } from 'react'
import type { ChangeEvent, FocusEvent, FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { EmptyState } from '../../components/EmptyState'
import { ErrorNotice } from '../../components/ErrorNotice'
import { RowsSkeleton } from '../../components/Skeleton'
import { validatesOnBlur } from '../../forms/blur'
import { TextField } from '../../forms/TextField'
import { useDocumentTitle } from '../../i18n/useDocumentTitle'
import { AddSavedAddressMutation, ChangeCustomerPasswordMutation, RemoveSavedAddressMutation, RequestCustomerEmailChangeMutation, SetDefaultSavedAddressMutation, ShopperAddressesQuery, UpdateCustomerProfileMutation, UpdateSavedAddressMutation } from '../../graphql/operations'
import { errorMessage } from '../../graphql/errors'

type Field = 'name' | 'email' | 'currentPassword' | 'newPassword' | 'addressLabel' | 'addressStreet' | 'addressCity'
/** What came of the last form sent: shown in that form. */
type Feedback = { form: 'profile' | 'email' | 'password'; notice?: string; cause?: unknown } | undefined

const SECTIONS = [
  { id: 'perfil', title: 'identity.profileTitle' },
  { id: 'correo', title: 'identity.emailTitle' },
  { id: 'contrasena', title: 'identity.changePassword' },
  { id: 'direcciones', title: 'addresses.title' },
]

/** The text of what is wrong with a field, if anything. */
function problem(field: Field, value: string): string | undefined {
  const trimmed = value.trim()
  switch (field) {
    case 'name': return trimmed.length < 2 || trimmed.length > 120 ? 'identity.profileNameInvalid' : undefined
    case 'email': return /^\S+@\S+$/.test(trimmed) ? undefined : 'errors.INVALID_EMAIL'
    case 'currentPassword': return value ? undefined : 'identity.currentPasswordRequired'
    case 'newPassword': return value.length < 10 ? 'identity.passwordMinimum' : value.length > 1024 ? 'identity.passwordMaximum' : undefined
    case 'addressLabel': return trimmed ? undefined : 'addresses.labelRequired'
    case 'addressStreet': return trimmed ? undefined : 'addresses.streetRequired'
    case 'addressCity': return trimmed ? undefined : 'addresses.cityRequired'
  }
}

export default function ShopperAccountPage() {
  const { t } = useTranslation()
  const { user, signOut, updateUserProfile } = useAuth()
  const client = useApolloClient()
  const [name, setName] = useState(user?.name ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [feedback, setFeedback] = useState<Feedback>()
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<Field, string>>>({})
  const [savingProfile, setSavingProfile] = useState(false)
  const [requestingEmail, setRequestingEmail] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)
  const [addressLabel, setAddressLabel] = useState('')
  const [addressStreet, setAddressStreet] = useState('')
  const [addressCity, setAddressCity] = useState('')
  const [addressState, setAddressState] = useState('')
  const [addressZip, setAddressZip] = useState('')
  const [addressDefault, setAddressDefault] = useState(false)
  const [editingAddressId, setEditingAddressId] = useState('')
  const [showAddressForm, setShowAddressForm] = useState(false)
  const [deleting, setDeleting] = useState<{ id: string; label: string }>()
  const [deleteError, setDeleteError] = useState('')
  const [savingAddress, setSavingAddress] = useState(false)
  const [addressError, setAddressError] = useState<unknown>()
  const [addressNotice, setAddressNotice] = useState('')
  const addressesQuery = useQuery(ShopperAddressesQuery)
  const addresses = addressesQuery.data?.me?.addresses ?? []
  const values: Record<Field, string> = { name, email, currentPassword, newPassword, addressLabel, addressStreet, addressCity }

  /** The behaviour of a field: checked when it is left, clean again as soon as it is edited. */
  const field = (key: Field, set: (value: string) => void) => ({
    id: `account-${key}`,
    value: values[key],
    error: fieldErrors[key] && t(fieldErrors[key]),
    onBlur: (event: FocusEvent) => {
      if (validatesOnBlur(event)) setFieldErrors(current => ({ ...current, [key]: problem(key, values[key]) }))
    },
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      set(event.target.value)
      setFieldErrors(current => ({ ...current, [key]: undefined }))
    },
  })

  /** Marks what is wrong in these fields and goes to the first one; false when nothing is. */
  function findErrors(keys: Field[], extra: Partial<Record<Field, string>> = {}): boolean {
    const errors = Object.fromEntries(keys.map(key => [key, problem(key, values[key]) ?? extra[key]]))
    setFieldErrors(current => ({ ...current, ...errors }))
    const first = keys.find(key => errors[key])
    if (first) document.getElementById(`account-${first}`)?.focus()
    return !!first
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault(); setFeedback(undefined)
    if (findErrors(['name'])) return
    setSavingProfile(true)
    try {
      const { data } = await client.mutate({ mutation: UpdateCustomerProfileMutation, variables: { name: name.trim() }, fetchPolicy: 'no-cache' })
      if (!data) throw new Error('Empty profile response')
      const updated = data.updateCustomerProfile
      updateUserProfile(updated)
      setName(updated.name)
      setFeedback({ form: 'profile', notice: t('identity.profileSaved') })
    } catch (cause) { setFeedback({ form: 'profile', cause }) }
    finally { setSavingProfile(false) }
  }
  async function requestEmailChange(event: FormEvent) {
    event.preventDefault(); setFeedback(undefined)
    if (findErrors(['email'], { email: email.trim().toLowerCase() === user?.email.toLowerCase() ? 'identity.profileEmailUnchanged' : undefined })) return
    setRequestingEmail(true)
    try {
      await client.mutate({ mutation: RequestCustomerEmailChangeMutation, variables: { email: email.trim() }, fetchPolicy: 'no-cache' })
      setFeedback({ form: 'email', notice: t('identity.emailPending') })
    } catch (cause) { setFeedback({ form: 'email', cause }) }
    finally { setRequestingEmail(false) }
  }
  async function changePassword(event: FormEvent) {
    event.preventDefault(); setFeedback(undefined)
    if (findErrors(['currentPassword', 'newPassword'])) return
    setChangingPassword(true)
    try {
      await client.mutate({ mutation: ChangeCustomerPasswordMutation, variables: { currentPassword, newPassword }, fetchPolicy: 'no-cache' })
      setCurrentPassword(''); setNewPassword('')
      setFeedback({ form: 'password', notice: t('identity.passwordChanged') })
      await signOut()
    } catch (cause) { setFeedback({ form: 'password', cause }) }
    finally { setChangingPassword(false) }
  }
  function resetAddressForm() {
    setEditingAddressId(''); setShowAddressForm(false); setAddressLabel(''); setAddressStreet(''); setAddressCity(''); setAddressState(''); setAddressZip(''); setAddressDefault(false)
    setAddressError(undefined); setAddressNotice(''); setFieldErrors({})
  }
  function editAddress(address: typeof addresses[number]) {
    setEditingAddressId(address.id); setShowAddressForm(true); setAddressLabel(address.label); setAddressStreet(address.street); setAddressCity(address.city)
    setAddressState(address.state ?? ''); setAddressZip(address.zipCode ?? ''); setAddressDefault(address.isDefault); setFieldErrors({}); setAddressError(undefined); setAddressNotice('')
  }
  async function saveAddress(event: FormEvent) {
    event.preventDefault(); setAddressError(undefined); setAddressNotice('')
    const userId = addressesQuery.data?.me?.id
    const label = addressLabel.trim(), street = addressStreet.trim(), city = addressCity.trim()
    if (findErrors(['addressLabel', 'addressStreet', 'addressCity']) || !userId) return
    setSavingAddress(true)
    try {
      const address = { label, street, city, state: addressState.trim() || null, zipCode: addressZip.trim() || null, isDefault: addressDefault }
      if (editingAddressId) await client.mutate({ mutation: UpdateSavedAddressMutation, variables: { userId, addressId: editingAddressId, address }, fetchPolicy: 'no-cache' })
      else await client.mutate({ mutation: AddSavedAddressMutation, variables: { userId, address }, fetchPolicy: 'no-cache' })
      await addressesQuery.refetch()
      setAddressNotice(editingAddressId ? t('addresses.updated') : t('addresses.saved'))
      setEditingAddressId(''); setShowAddressForm(false); setAddressLabel(''); setAddressStreet(''); setAddressCity(''); setAddressState(''); setAddressZip(''); setAddressDefault(false)
    } catch (cause) { setAddressError(cause) }
    finally { setSavingAddress(false) }
  }
  async function setDefaultAddress(addressId: string) {
    const userId = addressesQuery.data?.me?.id
    if (!userId) return
    setAddressError(undefined); setAddressNotice(''); setSavingAddress(true)
    try {
      await client.mutate({ mutation: SetDefaultSavedAddressMutation, variables: { userId, addressId }, fetchPolicy: 'no-cache' })
      await addressesQuery.refetch(); setAddressNotice(t('addresses.defaultSaved'))
    } catch (cause) { setAddressError(cause) }
    finally { setSavingAddress(false) }
  }
  async function removeAddress(addressId: string) {
    const userId = addressesQuery.data?.me?.id
    if (!userId) return
    setDeleteError(''); setAddressError(undefined); setAddressNotice(''); setSavingAddress(true)
    try {
      await client.mutate({ mutation: RemoveSavedAddressMutation, variables: { userId, addressId }, fetchPolicy: 'no-cache' })
      await addressesQuery.refetch()
      if (editingAddressId === addressId) resetAddressForm()
      setAddressNotice(t('addresses.removed')); setDeleting(undefined)
    } catch (cause) { setDeleteError(errorMessage(cause)) }
    finally { setSavingAddress(false) }
  }
  function openAddressForm() {
    resetAddressForm(); setShowAddressForm(true); setAddressDefault(addresses.length === 0)
  }
  const said = (form: NonNullable<Feedback>['form'], operation: string) => feedback?.form === form && (feedback.notice
    ? <p role="status" className="notice notice-positive">{feedback.notice}</p>
    : <ErrorNotice error={feedback.cause} operation={operation} />)
  const noAddresses = !!addressesQuery.data && !addressesQuery.error && addresses.length === 0
  useDocumentTitle('shopper.accountTitle')
  return (
    <main className="page-container py-10">
      <Link className="btn-text" to="/">{t('shopper.backToStore')}</Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="section-kicker">{t('shopper.accountKicker')}</p>
          <h1 className="mt-1 text-title-card font-bold md:text-display-section">{t('shopper.accountTitle')}</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link className="btn-secondary" to="/mis-pedidos">{t('shopper.viewOrders')}</Link>
          <button className="btn-secondary" type="button" onClick={() => void signOut()}>{t('shopper.signOut')}</button>
        </div>
      </div>
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12">
        <nav aria-label={t('shopper.accountSections')} className="rounded-2xl border border-canvas-soft p-2 lg:sticky lg:top-6">
          <ul>
            {SECTIONS.map(section => <li key={section.id}><a className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium hover:bg-canvas-soft" href={`#${section.id}`}>{t(section.title)}</a></li>)}
          </ul>
        </nav>
        <div className="grid min-w-0 gap-10 divide-y divide-canvas-soft [&>*:not(:last-child)]:pb-10">
          <section id="perfil" className="scroll-mt-6" aria-labelledby="profile-heading">
            <h2 id="profile-heading" className="text-title-small font-bold">{t('identity.profileTitle')}</h2>
            <p className="mt-1 text-sm text-body">{t('identity.profileText')}</p>
            <form className="mt-4 grid max-w-lg gap-4" onSubmit={event => void saveProfile(event)} noValidate aria-busy={savingProfile}>
              <TextField label={t('identity.name')} autoComplete="name" {...field('name', setName)} />
              {said('profile', 'UpdateCustomerProfile')}
              <button className="btn-primary justify-self-start" type="submit" disabled={savingProfile}>{savingProfile ? t('identity.savingProfile') : t('identity.saveProfile')}</button>
            </form>
          </section>
          <section id="correo" className="scroll-mt-6" aria-labelledby="email-heading">
            <h2 id="email-heading" className="text-title-small font-bold">{t('identity.emailTitle')}</h2>
            <p className="mt-1 text-sm text-body">{t('identity.emailText')}</p>
            <form className="mt-4 grid max-w-lg gap-4" onSubmit={event => void requestEmailChange(event)} noValidate aria-busy={requestingEmail}>
              <TextField label={t('identity.email')} type="email" autoComplete="email" {...field('email', setEmail)} />
              {said('email', 'RequestCustomerEmailChange')}
              <button className="btn-secondary justify-self-start" type="submit" disabled={requestingEmail}>{requestingEmail ? t('identity.savingProfile') : t('identity.saveEmail')}</button>
            </form>
          </section>
          <section id="contrasena" className="scroll-mt-6" aria-labelledby="password-heading">
            <h2 id="password-heading" className="text-title-small font-bold">{t('identity.changePassword')}</h2>
            <p className="mt-1 text-sm text-body">{t('identity.changePasswordText')}</p>
            <form className="mt-4 grid max-w-lg gap-4" onSubmit={event => void changePassword(event)} noValidate aria-busy={changingPassword}>
              <TextField label={t('identity.currentPassword')} type="password" autoComplete="current-password" {...field('currentPassword', setCurrentPassword)} />
              <TextField label={t('identity.newPassword')} type="password" autoComplete="new-password" {...field('newPassword', setNewPassword)} />
              {said('password', 'ChangeCustomerPassword')}
              <button className="btn-secondary justify-self-start" type="submit" disabled={changingPassword}>{t(changingPassword ? 'identity.resettingPassword' : 'identity.resetPassword')}</button>
            </form>
          </section>
          <section id="direcciones" className="scroll-mt-6" aria-labelledby="saved-addresses-heading">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h2 id="saved-addresses-heading" className="text-title-small font-bold">{t('addresses.title')}</h2><p className="mt-1 text-sm text-body">{t('addresses.description')}</p></div>
              {!showAddressForm && !noAddresses && addresses.length < 25 && <button type="button" className="btn-secondary" onClick={openAddressForm}>{t('addresses.add')}</button>}
            </div>
            {addressesQuery.loading && !addressesQuery.data && <RowsSkeleton heading={false} rows={2} className="mt-4" label={t('addresses.loading')} />}
            {addressesQuery.error && <ErrorNotice className="mt-4" error={addressesQuery.error} operation="ShopperAddresses" onRetry={() => void addressesQuery.refetch().catch(() => undefined)} />}
            {noAddresses && !showAddressForm && <div className="mt-4"><EmptyState title={t('addresses.emptyTitle')} text={t('addresses.emptyBody')}><button type="button" className="btn-primary mt-2" onClick={openAddressForm}>{t('addresses.add')}</button></EmptyState></div>}
            {addresses.length > 0 && <ul className="mt-4 divide-y divide-canvas-soft rounded-2xl border border-canvas-soft bg-canvas">
              {addresses.map(address => <li key={address.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
                <div className="min-w-0">
                  <h3 className="font-bold">{address.label}</h3>
                  <p className="mt-1 text-sm">{[address.street, address.city, address.state, address.zipCode].filter(Boolean).join(', ')}</p>
                  {address.isDefault && <p className="mt-1 text-sm text-body">{t('addresses.default')}</p>}
                </div>
                <div className="flex flex-wrap gap-2"><button type="button" className="btn-secondary text-sm" disabled={savingAddress} onClick={() => editAddress(address)}>{t('addresses.edit')}</button>{!address.isDefault && <button type="button" className="btn-secondary text-sm" disabled={savingAddress} onClick={() => void setDefaultAddress(address.id)}>{t('addresses.makeDefault')}</button>}<button type="button" className="btn-secondary text-sm text-negative" disabled={savingAddress} onClick={() => { setDeleteError(''); setDeleting(address) }}>{t('addresses.delete')}</button></div>
              </li>)}
            </ul>}
            {showAddressForm && <form key={editingAddressId} className="mt-4 grid max-w-xl gap-4 rounded-2xl border border-canvas-soft p-4 md:p-6" onSubmit={event => void saveAddress(event)} noValidate aria-busy={savingAddress}>
              <h3 className="font-bold">{t(editingAddressId ? 'addresses.editTitle' : 'addresses.addTitle')}</h3>
              <TextField label={t('addresses.label')} maxLength={60} autoFocus {...field('addressLabel', setAddressLabel)} />
              <TextField label={t('addresses.street')} autoComplete="address-line1" {...field('addressStreet', setAddressStreet)} />
              <TextField label={t('addresses.city')} autoComplete="address-level2" {...field('addressCity', setAddressCity)} />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField id="account-addressState" label={t('addresses.state')} autoComplete="address-level1" value={addressState} onChange={event => setAddressState(event.target.value)} />
                <TextField id="account-addressZip" label={t('addresses.zip')} autoComplete="postal-code" inputMode="numeric" value={addressZip} onChange={event => setAddressZip(event.target.value)} />
              </div>
              <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={addressDefault} onChange={event => setAddressDefault(event.target.checked)} />{t('addresses.setDefault')}</label>
              {addressError != null && <ErrorNotice error={addressError} operation={editingAddressId ? 'UpdateSavedAddress' : 'AddSavedAddress'} />}
              <div className="flex flex-wrap gap-3"><button type="submit" className="btn-primary" disabled={savingAddress}>{savingAddress ? t('identity.savingProfile') : t('addresses.save')}</button><button type="button" className="btn-secondary" disabled={savingAddress} onClick={resetAddressForm}>{t('addresses.cancel')}</button></div>
            </form>}
            {addressNotice && <p role="status" className="notice notice-positive mt-4">{addressNotice}</p>}
            {!showAddressForm && addressError != null && <ErrorNotice className="mt-4" error={addressError} operation="SetDefaultSavedAddress" />}
          </section>
        </div>
      </div>
      {deleting && <ConfirmDialog
        title={t('addresses.confirmDeleteTitle', { label: deleting.label })}
        text={t('addresses.confirmDelete')}
        confirmLabel={t('addresses.confirmDeleteAction')}
        cancelLabel={t('addresses.cancel')}
        busy={savingAddress}
        error={deleteError || undefined}
        onCancel={() => setDeleting(undefined)}
        onConfirm={() => void removeAddress(deleting.id)}
      />}
    </main>
  )
}
