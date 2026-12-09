import { useMutation, useQuery } from '@apollo/client/react'
import { useState } from 'react'
import type { FocusEvent, FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import { EmptyState } from '../../../components/EmptyState'
import { ErrorNotice } from '../../../components/ErrorNotice'
import { TableSkeleton } from '../../../components/Skeleton'
import { validatesOnBlur } from '../../../forms/blur'
import { TextField } from '../../../forms/TextField'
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

type TextKey = Exclude<keyof StoreForm, 'isActive'>
type FieldErrors = Partial<Record<TextKey, string>>

const FIELD_IDS: Record<TextKey, string> = {
  name: 'store-name', street: 'store-street', city: 'store-city', state: 'store-state', zipCode: 'store-zip', phone: 'store-phone',
  schedule: 'store-schedule', deliveryFee: 'store-delivery-fee', freeDeliveryThreshold: 'store-free-delivery', lat: 'store-lat', lng: 'store-lng',
}
const LABELS: Record<TextKey, string> = {
  name: 'name', street: 'street', city: 'city', state: 'state', zipCode: 'zipCode', phone: 'phone', schedule: 'schedule',
  deliveryFee: 'deliveryFee', freeDeliveryThreshold: 'freeDeliveryThreshold', lat: 'latitude', lng: 'longitude',
}
/** In the order of the form, to focus the first one with a problem. */
const FIELDS = Object.keys(FIELD_IDS) as TextKey[]

function optionalNumber(value: string): number | null {
  return value.trim() ? Number(value) : null
}

/** The problem of each field, as a key of `adminStores`. */
function validate(form: StoreForm): FieldErrors {
  const errors: FieldErrors = {}
  if (!form.name.trim()) errors.name = 'nameRequired'
  if (!form.street.trim()) errors.street = 'streetRequired'
  if (!form.city.trim()) errors.city = 'cityRequired'
  const fee = optionalNumber(form.deliveryFee)
  if (fee == null || !Number.isFinite(fee) || fee < 0) errors.deliveryFee = 'invalidAmount'
  const threshold = optionalNumber(form.freeDeliveryThreshold)
  if (threshold != null && (!Number.isFinite(threshold) || threshold < 0)) errors.freeDeliveryThreshold = 'invalidAmount'
  const lat = optionalNumber(form.lat)
  if (lat != null && (!Number.isFinite(lat) || Math.abs(lat) > 90)) errors.lat = 'invalidLatitude'
  const lng = optionalNumber(form.lng)
  if (lng != null && (!Number.isFinite(lng) || Math.abs(lng) > 180)) errors.lng = 'invalidLongitude'
  return errors
}

function AdminStoresPage() {
  const { t, i18n } = useTranslation()
  const [form, setForm] = useState<StoreForm>(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [failure, setFailure] = useState<{ from: 'form' | 'list'; error: unknown; operation: string } | null>(null)
  // The store about to be deactivated: from its row, or by saving the form with "Active" unchecked.
  const [deactivating, setDeactivating] = useState<{ store: Store; fromForm: boolean } | null>(null)
  const [dialogError, setDialogError] = useState('')
  const [notice, setNotice] = useState('')
  useDocumentTitle('menu.sucursales')

  const stores = useQuery(AdminStoresQuery, { variables: { activeOnly: false }, fetchPolicy: 'cache-and-network' })
  const [createStore, createState] = useMutation(CreateStoreMutation, { refetchQueries: [AdminStoresQuery], awaitRefetchQueries: true })
  const [updateStore, updateState] = useMutation(UpdateStoreMutation, { refetchQueries: [AdminStoresQuery], awaitRefetchQueries: true })
  const saving = createState.loading || updateState.loading
  const rows = stores.data?.stores ?? []

  function beginEdit(store: Store) {
    setEditingId(store.id)
    setFailure(null)
    setFieldErrors({})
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
    setFailure(null)
    setFieldErrors({})
    setNotice('')
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const errors = validate(form)
    setFieldErrors(errors)
    const invalid = FIELDS.find(field => errors[field])
    if (invalid) {
      document.getElementById(FIELD_IDS[invalid])?.focus()
      return
    }
    const edited = rows.find(store => store.id === editingId)
    if (edited?.isActive && !form.isActive) setDeactivating({ store: edited, fromForm: true })
    else void save()
  }

  async function save() {
    setFailure(null)
    setNotice('')
    const deliveryFee = Number(form.deliveryFee)
    const threshold = optionalNumber(form.freeDeliveryThreshold)
    const lat = optionalNumber(form.lat)
    const lng = optionalNumber(form.lng)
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
      setFailure({ from: 'form', error: reason, operation: editingId ? 'UpdateStore' : 'CreateStore' })
    }
  }

  async function confirmDeactivation() {
    if (!deactivating) return
    if (deactivating.fromForm) {
      setDeactivating(null)
      await save()
      return
    }
    setDialogError('')
    try {
      await setActive(deactivating.store)
      setDeactivating(null)
    } catch (reason) {
      setDialogError(errorMessage(reason))
    }
  }

  /** Switches the store on or off. */
  async function setActive(store: Store) {
    setFailure(null)
    setNotice('')
    await updateStore({ variables: { id: store.id, input: { isActive: !store.isActive } } })
    setNotice(t(store.isActive ? 'adminStores.deactivated' : 'adminStores.activated', { name: store.name }))
    if (editingId === store.id) setForm(current => ({ ...current, isActive: !store.isActive }))
  }

  function toggleActive(store: Store) {
    setDialogError('')
    if (store.isActive) setDeactivating({ store, fromForm: false })
    else setActive(store).catch((reason: unknown) => setFailure({ from: 'list', error: reason, operation: 'UpdateStore' }))
  }

  /** What every text field of the form shares. */
  const field = (key: TextKey) => ({
    id: FIELD_IDS[key],
    label: t(`adminStores.${LABELS[key]}`),
    value: form[key],
    error: fieldErrors[key] && t(`adminStores.${fieldErrors[key]}`),
    onChange: (event: { target: { value: string } }) => {
      const { value } = event.target
      setForm(current => ({ ...current, [key]: value }))
      setFieldErrors(current => ({ ...current, [key]: undefined }))
    },
    onBlur: (event: FocusEvent) => {
      if (validatesOnBlur(event)) setFieldErrors(current => ({ ...current, [key]: validate(form)[key] }))
    },
  })

  return (
    <div className="mx-auto flex max-w-300 flex-col gap-6">
      <header>
        <p className="text-sm font-medium text-text">{t('adminStores.kicker')}</p>
        <h1 className="page-title mt-1">{t('adminStores.title')}</h1>
        <p className="mt-2 max-w-3xl text-sm text-body">{t('adminStores.description')}</p>
      </header>

      {notice && <p className="notice notice-positive" role="status">{notice}</p>}

      <section className="rounded-2xl border border-line bg-canvas p-4 sm:p-6" aria-labelledby="store-form-heading">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="store-form-heading" className="text-title-small font-bold">{t(editingId ? 'adminStores.editTitle' : 'adminStores.newTitle')}</h2>
            <p className="mt-1 text-sm text-body">{t('adminStores.formDescription')}</p>
          </div>
          {editingId && <button type="button" className="btn-secondary" onClick={resetForm}>{t('adminStores.cancelEdit')}</button>}
        </div>
        <form className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3" noValidate onSubmit={submit}>
          <TextField {...field('name')} maxLength={120} required />
          <div className="grid sm:col-span-2"><TextField {...field('street')} required /></div>
          <TextField {...field('city')} required />
          <TextField {...field('state')} />
          <TextField {...field('zipCode')} inputMode="numeric" />
          <TextField {...field('phone')} type="tel" maxLength={20} />
          <TextField {...field('schedule')} maxLength={200} placeholder={t('adminStores.schedulePlaceholder')} />
          <TextField {...field('deliveryFee')} type="number" min="0" step="0.01" required />
          <div className="grid gap-2">
            <TextField {...field('freeDeliveryThreshold')} type="number" min="0" step="0.01" />
            <p className="text-sm text-body">{t('adminStores.thresholdHint')}</p>
          </div>
          <TextField {...field('lat')} type="number" min="-90" max="90" step="any" />
          <TextField {...field('lng')} type="number" min="-180" max="180" step="any" />
          {editingId && <label className="flex min-h-11 items-center gap-3 self-end text-sm font-medium"><input type="checkbox" checked={form.isActive} onChange={e => setForm({ ...form, isActive: e.target.checked })} />{t('adminStores.active')}</label>}
          {failure?.from === 'form' && <ErrorNotice className="sm:col-span-2 xl:col-span-3" error={failure.error} operation={failure.operation} />}
          <div className="flex flex-wrap gap-3 sm:col-span-2 xl:col-span-3">
            <button className="btn-primary" type="submit" disabled={saving}>{t(saving ? 'adminStores.saving' : editingId ? 'adminStores.saveChanges' : 'adminStores.create')}</button>
            {!editingId && <button className="btn-secondary" type="button" onClick={resetForm}>{t('adminStores.clear')}</button>}
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-line bg-canvas p-4 sm:p-6" aria-labelledby="store-list-heading">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div><h2 id="store-list-heading" className="text-title-small font-bold">{t('adminStores.listTitle')}</h2><p className="mt-1 text-sm text-body">{t('adminStores.listDescription')}</p></div>
          {stores.data && <span className="text-sm text-body">{t('adminStores.count', { count: rows.length })}</span>}
        </div>
        {stores.loading && !stores.data ? <TableSkeleton label={t('adminStores.loading')} /> : stores.error && !stores.data ? (
          <ErrorNotice error={stores.error} operation="AdminStores" onRetry={() => void stores.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title={t('adminStores.emptyTitle')} text={t('adminStores.emptyText')} />
        ) : (
          <>
          {stores.error && <div className="notice notice-warning mb-4" role="alert"><p>{t('adminStores.staleData')}</p><button className="btn-text" type="button" onClick={() => void stores.refetch()}>{t('common.retry')}</button></div>}
          {failure?.from === 'list' && <ErrorNotice className="mb-4" error={failure.error} operation={failure.operation} />}
          <div className="table-frame">
            <table className="data-table min-w-224">
              <caption className="sr-only">{t('adminStores.listTitle')}</caption>
              <thead><tr><th scope="col">{t('adminStores.name')}</th><th scope="col">{t('adminStores.address')}</th><th scope="col">{t('adminStores.phone')}</th><th className="num" scope="col">{t('adminStores.deliveryFee')}</th><th scope="col">{t('adminStores.status')}</th><th scope="col">{t('adminStores.actions')}</th></tr></thead>
              <tbody>{rows.map(store => (
                <tr key={store.id}>
                  <th scope="row">{store.name}<span className="mt-1 block font-normal text-body">{store.schedule || t('adminStores.noSchedule')}</span></th>
                  <td>{[store.address.street, store.address.city, store.address.state, store.address.zipCode].filter(Boolean).join(', ')}</td>
                  <td>{store.phone || '—'}</td>
                  <td className="num">{formatMoney(store.deliveryFee, i18n.language)}</td>
                  <td><span className={`badge ${store.isActive ? 'badge-positive' : 'badge-neutral'}`}>{t(store.isActive ? 'adminStores.active' : 'adminStores.inactive')}</span></td>
                  <td><div className="flex gap-3"><button className="btn-text" type="button" onClick={() => beginEdit(store)}>{t('adminStores.edit')}</button><button className="btn-text" type="button" onClick={() => toggleActive(store)} disabled={updateState.loading}>{t(store.isActive ? 'adminStores.deactivate' : 'adminStores.activate')}</button></div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          </>
        )}
      </section>

      {deactivating && (
        <ConfirmDialog
          title={t('adminStores.deactivateTitle', { name: deactivating.store.name })}
          text={t('adminStores.deactivateText')}
          confirmLabel={t('adminStores.deactivateConfirm')}
          cancelLabel={t('common.cancel')}
          busy={saving}
          error={dialogError || undefined}
          onCancel={() => setDeactivating(null)}
          onConfirm={() => void confirmDeactivation()}
        />
      )}
    </div>
  )
}

export default AdminStoresPage
