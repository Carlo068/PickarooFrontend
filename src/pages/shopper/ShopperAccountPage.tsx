import { useApolloClient } from '@apollo/client/react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { useDocumentTitle } from '../../i18n/useDocumentTitle'
import { ChangeCustomerPasswordMutation, RequestCustomerEmailChangeMutation, UpdateCustomerProfileMutation } from '../../graphql/operations'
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
        <div className="mt-7 flex flex-wrap gap-3">
          <Link className="btn-brand" to="/mis-pedidos">{t('shopper.viewOrders')}</Link>
          <button className="rounded-lg border border-(--pickaroo-border) px-4 py-2 font-semibold" type="button" onClick={() => void signOut()}>{t('shopper.signOut')}</button>
        </div>
      </section>
    </main>
  )
}
