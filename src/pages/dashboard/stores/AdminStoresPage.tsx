import { useMutation, useQuery } from '@apollo/client/react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../graphql/errors'
import { AdminStoresQuery, CreateStoreMutation, UpdateStoreMutation } from '../../../graphql/operations'
import type { AdminStoresQuery as AdminStoresResult } from '../../../gql/graphql'
import { formatMoney } from '../../../format'
import { useDocumentTitle } from '../../../i18n/useDocumentTitle'

type Store = AdminStoresResult['stores'][number]
type StoreForm = {
  name: string; street: string; city: string; state: string; zipCode: string
  phone: string; schedule: string; deliveryFee: string; freeDeliveryThreshold: string
  lat: string; lng: string; isActive: boolean
}

const emptyForm: StoreForm = {
  name: '', street: '', city: '', state: '', zipCode: '', phone: '', schedule: '',
  deliveryFee: '0', freeDeliveryThreshold: '', lat: '', lng: '', isActive: true,
}

function optionalNumber(value: string): number | null {
  return value.trim() ? Number(value) : null
}

function AdminStoresPage() {
  const { t, i18n } = useTranslation()
  const [form, setForm] = useState<StoreForm>(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  useDocumentTitle('menu.sucursales')

  const stores = useQuery(AdminStoresQuery, { variables: { activeOnly: false }, fetchPolicy: 'cache-and-network' })
  const [createStore, createState] = useMutation(CreateStoreMutation, { refetchQueries: [AdminStoresQuery], awaitRefetchQueries: true })
  const [updateStore, updateState] = useMutation(UpdateStoreMutation, { refetchQueries: [AdminStoresQuery], awaitRefetchQueries: true })
  const saving = createState.loading || updateState.loading
  const rows = stores.data?.stores ?? []

  function beginEdit(store: Store) {
    setEditingId(store.id)
    setError('')
    setNotice('')
    setForm({
      name: store.name,
      street: store.address.street,
      city: store.address.city,
      state: store.address.state ?? '',
      zipCode: store.address.zipCode ?? '',
      phone: store.phone ?? '',
      schedule: store.schedule ?? '',
      deliveryFee: String(store.deliveryFee),
      freeDeliveryThreshold: store.freeDeliveryThreshold == null ? '' : String(store.freeDeliveryThreshold),
      lat: store.address.lat == null ? '' : String(store.address.lat),
      lng: store.address.lng == null ? '' : String(store.address.lng),
      isActive: store.isActive,
    })
  }

  function resetForm() {
    setEditingId(null)
    setForm(emptyForm)
    setError('')
    setNotice('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    const deliveryFee = Number(form.deliveryFee)
    const threshold = optionalNumber(form.freeDeliveryThreshold)
    const lat = optionalNumber(form.lat)
    const lng = optionalNumber(form.lng)
    if (!Number.isFinite(deliveryFee) || deliveryFee < 0 || (threshold != null && (!Number.isFinite(threshold) || threshold < 0))) {
      setError(t('adminStores.invalidAmounts'))
      return
    }
    if ((lat != null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) || (lng != null && (!Number.isFinite(lng) || lng < -180 || lng > 180))) {
      setError(t('adminStores.invalidCoordinates'))
      return
    }
    const address = {
      street: form.street.trim(), city: form.city.trim(), state: form.state.trim() || null,
      zipCode: form.zipCode.trim() || null, lat, lng,
    }
    try {
      if (editingId) {
        await updateStore({ variables: { id: editingId, input: {
          name: form.name.trim(), address, phone: form.phone.trim() || null,
          schedule: form.schedule.trim() || null, deliveryFee, freeDeliveryThreshold: threshold,
          isActive: form.isActive,
        } } })
        setNotice(t('adminStores.updated'))
      } else {
        await createStore({ variables: { input: {
          name: form.name.trim(), address, phone: form.phone.trim() || null,
          schedule: form.schedule.trim() || null, deliveryFee, freeDeliveryThreshold: threshold,
        } } })
        setNotice(t('adminStores.created'))
      }
      setEditingId(null)
      setForm(emptyForm)
    } catch (reason) {
      setError(errorMessage(reason))
    }
  }

  async function toggleActive(store: Store) {
    setError('')
    setNotice('')
    try {
      await updateStore({ variables: { id: store.id, input: { isActive: !store.isActive } } })
      setNotice(t(store.isActive ? 'adminStores.deactivated' : 'adminStores.activated', { name: store.name }))
      if (editingId === store.id) setForm(current => ({ ...current, isActive: !store.isActive }))
    } catch (reason) {
      setError(errorMessage(reason))
    }
  }

  const fieldClass = 'form-control'

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-(--pickaroo-coral)">{t('adminStores.kicker')}</p>
        <h1 className="mt-1 text-2xl font-bold">{t('adminStores.title')}</h1>
        <p className="mt-2 max-w-3xl text-sm text-(--pickaroo-muted)">{t('adminStores.description')}</p>
      </header>

      {error && <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900" role="alert">{error}</p>}
      {notice && <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900" role="status">{notice}</p>}

      <section className="rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4 sm:p-6" aria-labelledby="store-form-heading">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="store-form-heading" className="text-lg font-bold">{t(editingId ? 'adminStores.editTitle' : 'adminStores.newTitle')}</h2>
            <p className="mt-1 text-sm text-(--pickaroo-muted)">{t('adminStores.formDescription')}</p>
          </div>
          {editingId && <button type="button" className="btn-secondary" onClick={resetForm}>{t('adminStores.cancelEdit')}</button>}
        </div>
        <form className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" onSubmit={submit}>
          <label className="flex flex-col gap-1 text-sm font-medium">{t('adminStores.name')}<input className={fieldClass} required maxLength={120} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
          <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">{t('adminStores.street')}<input className={fieldClass} required value={form.street} onChange={e => setForm({ ...form, street: e.target.value })} /></label>
          <label className="flex flex-col gap-1 text-sm font-medium">{t('adminStores.city')}<input className={fieldClass} required value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} /></label>
          <label className="flex flex-col gap-1 text-sm font-medium">{t('adminStores.state')}<input className={fieldClass} value={form.state} onChange={e => setForm({ ...form, state: e.target.value })} /></label>
          <label className="flex flex-col gap-1 text-sm font-medium">{t('adminStores.zipCode')}<input className={fieldClass} inputMode="numeric" value={form.zipCode} onChange={e => setForm({ ...form, zipCode: e.target.value })} /></label>
          <label className="flex flex-col gap-1 text-sm font-medium">{t('adminStores.phone')}<input className={fieldClass} type="tel" maxLength={20} value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></label>
          <label className="flex flex-col gap-1 text-sm font-medium">{t('adminStores.schedule')}<input className={fieldClass} maxLength={200} placeholder={t('adminStores.schedulePlaceholder')} value={form.schedule} onChange={e => setForm({ ...form, schedule: e.target.value })} /></label>
          <label className="flex flex-col gap-1 text-sm font-medium">{t('adminStores.deliveryFee')}<input className={fieldClass} type="number" min="0" step="0.01" required value={form.deliveryFee} onChange={e => setForm({ ...form, deliveryFee: e.target.value })} /></label>
          <label className="flex flex-col gap-1 text-sm font-medium">{t('adminStores.freeDeliveryThreshold')}<input className={fieldClass} type="number" min="0" step="0.01" value={form.freeDeliveryThreshold} onChange={e => setForm({ ...form, freeDeliveryThreshold: e.target.value })} /><span className="text-xs font-normal text-(--pickaroo-muted)">{t('adminStores.thresholdHint')}</span></label>
          <label className="flex flex-col gap-1 text-sm font-medium">{t('adminStores.latitude')}<input className={fieldClass} type="number" min="-90" max="90" step="any" value={form.lat} onChange={e => setForm({ ...form, lat: e.target.value })} /></label>
          <label className="flex flex-col gap-1 text-sm font-medium">{t('adminStores.longitude')}<input className={fieldClass} type="number" min="-180" max="180" step="any" value={form.lng} onChange={e => setForm({ ...form, lng: e.target.value })} /></label>
          {editingId && <label className="flex items-center gap-3 self-end rounded-xl bg-(--pickaroo-page) p-3 text-sm font-medium"><input type="checkbox" checked={form.isActive} onChange={e => setForm({ ...form, isActive: e.target.checked })} />{t('adminStores.active')}</label>}
          <div className="flex flex-wrap gap-3 sm:col-span-2 xl:col-span-3">
            <button className="btn-brand" type="submit" disabled={saving}>{t(saving ? 'adminStores.saving' : editingId ? 'adminStores.saveChanges' : 'adminStores.create')}</button>
            {!editingId && <button className="btn-secondary" type="button" onClick={resetForm}>{t('adminStores.clear')}</button>}
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4 sm:p-6" aria-labelledby="store-list-heading">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div><h2 id="store-list-heading" className="text-lg font-bold">{t('adminStores.listTitle')}</h2><p className="mt-1 text-sm text-(--pickaroo-muted)">{t('adminStores.listDescription')}</p></div>
          {stores.data && <span className="rounded-full bg-(--pickaroo-page) px-3 py-1 text-sm">{t('adminStores.count', { count: rows.length })}</span>}
        </div>
        {stores.loading && !stores.data ? <p className="py-8 text-sm text-(--pickaroo-muted)" role="status">{t('adminStores.loading')}</p> : stores.error && !stores.data ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900" role="alert"><p>{errorMessage(stores.error)}</p><button className="mt-2 font-semibold underline" type="button" onClick={() => void stores.refetch()}>{t('adminStores.retry')}</button></div>
        ) : rows.length === 0 ? (
          <div className="rounded-xl bg-(--pickaroo-page) p-8 text-center"><h3 className="font-semibold">{t('adminStores.emptyTitle')}</h3><p className="mt-1 text-sm text-(--pickaroo-muted)">{t('adminStores.emptyText')}</p></div>
        ) : (
          <>
          {stores.error && <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950" role="alert"><p>{t('adminStores.staleData')}</p><button className="mt-2 font-semibold underline" type="button" onClick={() => void stores.refetch()}>{t('adminStores.retry')}</button></div>}
          <div className="overflow-x-auto rounded-xl border border-(--pickaroo-border)">
            <table className="w-full min-w-[56rem] text-left text-sm">
              <caption className="sr-only">{t('adminStores.listTitle')}</caption>
              <thead className="bg-(--pickaroo-page) text-xs uppercase text-(--pickaroo-muted)"><tr><th className="px-3 py-3">{t('adminStores.name')}</th><th className="px-3 py-3">{t('adminStores.address')}</th><th className="px-3 py-3">{t('adminStores.phone')}</th><th className="px-3 py-3 text-right">{t('adminStores.deliveryFee')}</th><th className="px-3 py-3">{t('adminStores.status')}</th><th className="px-3 py-3">{t('adminStores.actions')}</th></tr></thead>
              <tbody className="divide-y divide-(--pickaroo-border)">{rows.map(store => (
                <tr key={store.id}>
                  <th scope="row" className="px-3 py-3 font-semibold">{store.name}<span className="mt-1 block text-xs font-normal text-(--pickaroo-muted)">{store.schedule || t('adminStores.noSchedule')}</span></th>
                  <td className="px-3 py-3">{[store.address.street, store.address.city, store.address.state, store.address.zipCode].filter(Boolean).join(', ')}</td>
                  <td className="px-3 py-3">{store.phone || '—'}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{formatMoney(store.deliveryFee, i18n.language)}</td>
                  <td className="px-3 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${store.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}>{t(store.isActive ? 'adminStores.active' : 'adminStores.inactive')}</span></td>
                  <td className="px-3 py-3"><div className="flex gap-3"><button className="font-semibold text-(--pickaroo-coral) underline" type="button" onClick={() => beginEdit(store)}>{t('adminStores.edit')}</button><button className="font-semibold underline" type="button" onClick={() => void toggleActive(store)} disabled={updateState.loading}>{t(store.isActive ? 'adminStores.deactivate' : 'adminStores.activate')}</button></div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          </>
        )}
      </section>
    </div>
  )
}

export default AdminStoresPage
