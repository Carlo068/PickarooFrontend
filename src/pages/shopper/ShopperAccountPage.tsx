import { useApolloClient, useQuery } from '@apollo/client/react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { useDocumentTitle } from '../../i18n/useDocumentTitle'
import { AddSavedAddressMutation, ChangeCustomerPasswordMutation, RemoveSavedAddressMutation, RequestCustomerEmailChangeMutation, SetDefaultSavedAddressMutation, ShopperAddressesQuery, UpdateCustomerProfileMutation, UpdateSavedAddressMutation } from '../../graphql/operations'
import { errorMessage } from '../../graphql/errors'

export default function ShopperAccountPage() {
  const { t } = useTranslation()
  const { user, signOut, updateUserProfile } = useAuth()
  const client = useApolloClient()
  const [name, setName] = useState(user?.name ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)
  const [requestingEmail, setRequestingEmail] = useState(false)
  const [addressLabel, setAddressLabel] = useState('')
  const [addressStreet, setAddressStreet] = useState('')
  const [addressCity, setAddressCity] = useState('')
  const [addressState, setAddressState] = useState('')
  const [addressZip, setAddressZip] = useState('')
  const [addressDefault, setAddressDefault] = useState(false)
  const [editingAddressId, setEditingAddressId] = useState('')
  const [showAddressForm, setShowAddressForm] = useState(false)
  const [deletingAddressId, setDeletingAddressId] = useState('')
  const [savingAddress, setSavingAddress] = useState(false)
  const [addressError, setAddressError] = useState('')
  const [addressNotice, setAddressNotice] = useState('')
  const addressesQuery = useQuery(ShopperAddressesQuery)
  const addresses = addressesQuery.data?.me?.addresses ?? []
  async function saveProfile(event: FormEvent) {
    event.preventDefault(); setNotice(''); setError('')
    const normalizedName = name.trim()
    if (normalizedName.length < 2 || normalizedName.length > 120) { setError(t('identity.profileNameInvalid')); return }
    setSavingProfile(true)
    try {
      const { data } = await client.mutate({ mutation: UpdateCustomerProfileMutation, variables: { name: normalizedName }, fetchPolicy: 'no-cache' })
      if (!data) throw new Error('Empty profile response')
      const updated = data.updateCustomerProfile
      updateUserProfile(updated)
      setName(updated.name)
      setNotice(t('identity.profileSaved'))
    } catch (cause) { setError(errorMessage(cause)) }
    finally { setSavingProfile(false) }
  }
  async function requestEmailChange(event: FormEvent) {
    event.preventDefault(); setNotice(''); setError('')
    if (!email.trim() || email.trim().toLowerCase() === user?.email.toLowerCase()) { setError(t('identity.profileEmailUnchanged')); return }
    setRequestingEmail(true)
    try {
      await client.mutate({ mutation: RequestCustomerEmailChangeMutation, variables: { email: email.trim() }, fetchPolicy: 'no-cache' })
      setNotice(t('identity.emailPending'))
    } catch (cause) { setError(errorMessage(cause)) }
    finally { setRequestingEmail(false) }
  }
  async function changePassword(event: FormEvent) {
    event.preventDefault(); setNotice(''); setError('')
    try {
      await client.mutate({ mutation: ChangeCustomerPasswordMutation, variables: { currentPassword, newPassword }, fetchPolicy: 'no-cache' })
      setCurrentPassword(''); setNewPassword('')
      setNotice(t('identity.passwordChanged'))
      await signOut()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not update password') }
  }
  function resetAddressForm() {
    setEditingAddressId(''); setShowAddressForm(false); setAddressLabel(''); setAddressStreet(''); setAddressCity(''); setAddressState(''); setAddressZip(''); setAddressDefault(false)
    setAddressError(''); setAddressNotice('')
  }
  function editAddress(address: typeof addresses[number]) {
    setEditingAddressId(address.id); setShowAddressForm(true); setAddressLabel(address.label); setAddressStreet(address.street); setAddressCity(address.city)
    setAddressState(address.state ?? ''); setAddressZip(address.zipCode ?? ''); setAddressDefault(address.isDefault); setAddressError(''); setAddressNotice('')
  }
  async function saveAddress(event: FormEvent) {
    event.preventDefault(); setAddressError(''); setAddressNotice('')
    const userId = addressesQuery.data?.me?.id
    const label = addressLabel.trim(), street = addressStreet.trim(), city = addressCity.trim()
    if (!userId || !label || !street || !city) { setAddressError(t('addresses.required')); return }
    if (!editingAddressId && addresses.length >= 25) { setAddressError(t('addresses.limit')); return }
    setSavingAddress(true)
    try {
      const address = { label, street, city, state: addressState.trim() || null, zipCode: addressZip.trim() || null, isDefault: addressDefault }
      if (editingAddressId) await client.mutate({ mutation: UpdateSavedAddressMutation, variables: { userId, addressId: editingAddressId, address }, fetchPolicy: 'no-cache' })
      else await client.mutate({ mutation: AddSavedAddressMutation, variables: { userId, address }, fetchPolicy: 'no-cache' })
      await addressesQuery.refetch()
      setAddressNotice(editingAddressId ? t('addresses.updated') : t('addresses.saved'))
      setEditingAddressId(''); setShowAddressForm(false); setAddressLabel(''); setAddressStreet(''); setAddressCity(''); setAddressState(''); setAddressZip(''); setAddressDefault(false)
    } catch (cause) { setAddressError(errorMessage(cause)) }
    finally { setSavingAddress(false) }
  }
  async function setDefaultAddress(addressId: string) {
    const userId = addressesQuery.data?.me?.id
    if (!userId) return
    setAddressError(''); setAddressNotice(''); setSavingAddress(true)
    try {
      await client.mutate({ mutation: SetDefaultSavedAddressMutation, variables: { userId, addressId }, fetchPolicy: 'no-cache' })
      await addressesQuery.refetch(); setAddressNotice(t('addresses.defaultSaved'))
    } catch (cause) { setAddressError(errorMessage(cause)) }
    finally { setSavingAddress(false) }
  }
  async function removeAddress(addressId: string) {
    const userId = addressesQuery.data?.me?.id
    if (!userId) return
    setAddressError(''); setAddressNotice(''); setSavingAddress(true)
    try {
      await client.mutate({ mutation: RemoveSavedAddressMutation, variables: { userId, addressId }, fetchPolicy: 'no-cache' })
      await addressesQuery.refetch(); setAddressNotice(t('addresses.removed')); setDeletingAddressId('')
      if (editingAddressId === addressId) resetAddressForm()
    } catch (cause) { setAddressError(errorMessage(cause)) }
    finally { setSavingAddress(false) }
  }
  useDocumentTitle('shopper.accountTitle')
  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <Link className="text-sm text-(--pickaroo-muted) hover:text-(--pickaroo-orange)" to="/">{t('shopper.backToStore')}</Link>
      <section className="mt-5 rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-6 shadow-sm">
        <p className="section-kicker">{t('shopper.accountKicker')}</p>
        <h1 className="mt-1 text-3xl font-bold">{t('shopper.accountTitle')}</h1>
        <form className="mt-6 grid max-w-lg gap-4" onSubmit={saveProfile}>
          <label className="grid gap-1"><span>{t('identity.name')}</span><input required minLength={2} maxLength={120} value={name} onChange={event => setName(event.target.value)} className="rounded-lg border border-(--pickaroo-border) bg-(--pickaroo-panel) px-3 py-2" /></label>
          {notice && <p role="status">{notice}</p>}{error && <p role="alert" className="text-red-700">{error}</p>}
          <button className="btn-brand justify-self-start" type="submit" disabled={savingProfile}>{savingProfile ? t('identity.savingProfile') : t('identity.saveProfile')}</button>
        </form>
        <form className="mt-6 grid max-w-lg gap-4 border-t border-(--pickaroo-border) pt-6" onSubmit={requestEmailChange}>
          <label className="grid gap-1"><span>{t('identity.email')}</span><input required type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} className="rounded-lg border border-(--pickaroo-border) bg-(--pickaroo-panel) px-3 py-2" /></label>
          <button className="btn-brand justify-self-start" type="submit" disabled={requestingEmail}>{requestingEmail ? t('identity.savingProfile') : t('identity.saveEmail')}</button>
        </form>
        <form className="mt-8 grid max-w-lg gap-4 border-t border-(--pickaroo-border) pt-6" onSubmit={changePassword}>
          <h2 className="text-lg font-semibold">{t('identity.changePassword')}</h2>
          <label className="grid gap-1"><span>{t('identity.currentPassword')}</span><input type="password" required maxLength={1024} autoComplete="current-password" value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} className="rounded-lg border border-(--pickaroo-border) bg-(--pickaroo-panel) px-3 py-2" /></label>
          <label className="grid gap-1"><span>{t('identity.newPassword')}</span><input type="password" required minLength={10} maxLength={1024} autoComplete="new-password" value={newPassword} onChange={event => setNewPassword(event.target.value)} className="rounded-lg border border-(--pickaroo-border) bg-(--pickaroo-panel) px-3 py-2" /></label>
          <button className="btn-brand justify-self-start" type="submit">{t('identity.newPassword')}</button>
        </form>
        <section className="mt-8 border-t border-(--pickaroo-border) pt-6" aria-labelledby="saved-addresses-heading">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 id="saved-addresses-heading" className="text-lg font-semibold">{t('addresses.title')}</h2><p className="mt-1 text-sm text-(--pickaroo-muted)">{t('addresses.description')}</p></div>
            {!showAddressForm && addresses.length < 25 && <button type="button" className="btn-brand" onClick={() => { resetAddressForm(); setShowAddressForm(true); setAddressDefault(addresses.length === 0) }}>{t('addresses.add')}</button>}
          </div>
          {addressesQuery.loading && <p role="status" className="mt-3">{t('addresses.loading')}</p>}
          {addressesQuery.error && <p role="alert" className="mt-3 text-red-700">{errorMessage(addressesQuery.error)} <button type="button" onClick={() => void addressesQuery.refetch()}>{t('addresses.retry')}</button></p>}
          {!addressesQuery.loading && !addressesQuery.error && addresses.length === 0 && <div className="mt-4 rounded-xl border border-dashed border-(--pickaroo-border) p-5"><h3 className="font-semibold">{t('addresses.emptyTitle')}</h3><p className="mt-1 text-sm text-(--pickaroo-muted)">{t('addresses.emptyBody')}</p></div>}
          <ul className="mt-4 grid gap-3">
            {addresses.map(address => <li key={address.id} className="rounded-xl border border-(--pickaroo-border) p-4">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{address.label} {address.isDefault && <span className="ml-2 rounded-full bg-orange-50 px-2 py-1 text-xs text-orange-800">{t('addresses.default')}</span>}</h3><p className="mt-1 text-sm">{[address.street, address.city, address.state, address.zipCode].filter(Boolean).join(', ')}</p></div>
                <div className="flex flex-wrap gap-2"><button type="button" className="rounded-lg border border-(--pickaroo-border) px-3 py-2 text-sm" disabled={savingAddress} onClick={() => editAddress(address)}>{t('addresses.edit')}</button>{!address.isDefault && <button type="button" className="rounded-lg border border-(--pickaroo-border) px-3 py-2 text-sm" disabled={savingAddress} onClick={() => void setDefaultAddress(address.id)}>{t('addresses.makeDefault')}</button>}<button type="button" className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-700" disabled={savingAddress} onClick={() => setDeletingAddressId(address.id)}>{t('addresses.delete')}</button></div>
              </div>
              {deletingAddressId === address.id && <div role="alertdialog" aria-label={t('addresses.confirmDeleteTitle')} className="mt-4 rounded-lg bg-red-50 p-3"><p>{t('addresses.confirmDelete', { label: address.label })}</p><div className="mt-3 flex gap-2"><button type="button" className="rounded-lg bg-red-700 px-3 py-2 text-sm font-semibold text-white" disabled={savingAddress} onClick={() => void removeAddress(address.id)}>{t('addresses.confirmDeleteAction')}</button><button type="button" className="rounded-lg border px-3 py-2 text-sm" onClick={() => setDeletingAddressId('')}>{t('addresses.cancel')}</button></div></div>}
            </li>)}
          </ul>
          {showAddressForm && <form className="mt-5 grid max-w-xl gap-3 rounded-xl border border-(--pickaroo-border) p-4" onSubmit={saveAddress}>
            <h3 className="font-semibold">{t(editingAddressId ? 'addresses.editTitle' : 'addresses.addTitle')}</h3>
            <label className="grid gap-1"><span>{t('addresses.label')}</span><input required maxLength={60} value={addressLabel} onChange={event => setAddressLabel(event.target.value)} className="rounded-lg border border-(--pickaroo-border) bg-(--pickaroo-panel) px-3 py-2" /></label>
            <label className="grid gap-1"><span>{t('addresses.street')}</span><input required value={addressStreet} onChange={event => setAddressStreet(event.target.value)} className="rounded-lg border border-(--pickaroo-border) bg-(--pickaroo-panel) px-3 py-2" /></label>
            <label className="grid gap-1"><span>{t('addresses.city')}</span><input required value={addressCity} onChange={event => setAddressCity(event.target.value)} className="rounded-lg border border-(--pickaroo-border) bg-(--pickaroo-panel) px-3 py-2" /></label>
            <div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1"><span>{t('addresses.state')}</span><input value={addressState} onChange={event => setAddressState(event.target.value)} className="rounded-lg border border-(--pickaroo-border) bg-(--pickaroo-panel) px-3 py-2" /></label><label className="grid gap-1"><span>{t('addresses.zip')}</span><input value={addressZip} onChange={event => setAddressZip(event.target.value)} className="rounded-lg border border-(--pickaroo-border) bg-(--pickaroo-panel) px-3 py-2" /></label></div>
            <label className="flex items-center gap-2"><input type="checkbox" checked={addressDefault} onChange={event => setAddressDefault(event.target.checked)} />{t('addresses.setDefault')}</label>
            {addressError && <p role="alert" className="text-red-700">{addressError}</p>}{addressNotice && <p role="status" className="text-emerald-700">{addressNotice}</p>}
            <div className="flex gap-2"><button type="submit" className="btn-brand" disabled={savingAddress}>{savingAddress ? t('identity.savingProfile') : t('addresses.save')}</button>{editingAddressId && <button type="button" className="rounded-lg border px-4 py-2" disabled={savingAddress} onClick={resetAddressForm}>{t('addresses.cancel')}</button>}</div>
          </form>}
          {!showAddressForm && addressNotice && <p role="status" className="mt-3 text-emerald-700">{addressNotice}</p>}
          {!editingAddressId && addressError && <p role="alert" className="mt-3 text-red-700">{addressError}</p>}
        </section>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link className="btn-brand" to="/mis-pedidos">{t('shopper.viewOrders')}</Link>
          <button className="rounded-lg border border-(--pickaroo-border) px-4 py-2 font-semibold" type="button" onClick={() => void signOut()}>{t('shopper.signOut')}</button>
        </div>
      </section>
    </main>
  )
}
