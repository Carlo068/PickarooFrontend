import { useMutation, useQuery } from '@apollo/client/react'
import { useState } from 'react'
import type { FocusEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { EmptyState } from '../../../components/EmptyState'
import { ErrorNotice } from '../../../components/ErrorNotice'
import { FormSkeleton } from '../../../components/Skeleton'
import { FieldError } from '../../../forms/FieldError'
import { validatesOnBlur } from '../../../forms/blur'
import { useCurrentStore } from '../../../dashboard/useCurrentStore'
import { PickupStoreQuery, UpdateStoreMutation } from '../../../graphql/operations'
import type { PickupConfigInput } from '../../../gql/graphql'
import { useDocumentTitle } from '../../../i18n/useDocumentTitle'

type PickupHours = PickupConfigInput['hours'][number]

const EMPTY_CONFIG: PickupConfigInput = {
  enabled: false,
  timeZone: 'America/Chihuahua',
  slotMinutes: 30,
  capacityPerSlot: 10,
  leadMinutes: 60,
  hours: [],
}

const TIME_ZONES = [
  'America/Chihuahua', 'America/Mexico_City', 'America/Tijuana', 'America/Hermosillo',
  'America/Cancun', 'America/Matamoros',
]
const DAYS = [1, 2, 3, 4, 5, 6, 7]

/** Problems by field, as a key of `pickupConfig`: the capacity, the week as a whole (`hours`) and each day. */
type FieldErrors = Partial<Record<'capacity' | 'hours' | `day${number}`, string>>

function validate(config: PickupConfigInput): FieldErrors {
  const errors: FieldErrors = {}
  const { capacityPerSlot: capacity } = config
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) errors.capacity = 'invalidCapacity'
  if (config.enabled && config.hours.length === 0) errors.hours = 'hoursRequired'
  for (const { dayOfWeek, open, close } of config.hours) if (!open || !close || open >= close) errors[`day${dayOfWeek}`] = 'invalidHours'
  return errors
}

function PickupConfigPage() {
  const { t } = useTranslation()
  const { stores, scope, store, loading: storesLoading } = useCurrentStore()
  const storeId = scope.kind === 'store' ? scope.id : null
  const query = useQuery(PickupStoreQuery, {
    variables: { id: storeId ?? '' },
    skip: !storeId,
    fetchPolicy: 'cache-and-network',
    notifyOnNetworkStatusChange: true,
  })
  const [updateStore, updateState] = useMutation(UpdateStoreMutation)
  const [draft, setDraft] = useState<{ storeId: string; config: PickupConfigInput } | null>(null)
  const [failure, setFailure] = useState<{ error: unknown } | null>(null)
  // What each field was told when it was left or saved; it clears as soon as that field is edited.
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [notice, setNotice] = useState('')
  useDocumentTitle('menu.sucursales-owner')

  const serverConfig = query.data?.store?.pickupConfig
  const config: PickupConfigInput = draft?.storeId === storeId
    ? draft.config
    : serverConfig
      ? {
          enabled: serverConfig.enabled,
          timeZone: serverConfig.timeZone,
          slotMinutes: serverConfig.slotMinutes,
          capacityPerSlot: serverConfig.capacityPerSlot,
          leadMinutes: serverConfig.leadMinutes,
          hours: serverConfig.hours.map(({ dayOfWeek, open, close }) => ({ dayOfWeek, open, close })),
        }
      : EMPTY_CONFIG

  function setConfig(update: PickupConfigInput | ((current: PickupConfigInput) => PickupConfigInput)) {
    if (!storeId) return
    setDraft(currentDraft => {
      const current = currentDraft?.storeId === storeId ? currentDraft.config : config
      return { storeId, config: typeof update === 'function' ? update(current) : update }
    })
  }

  const saving = updateState.loading
  const selectedStore = query.data?.store

  function setDay(dayOfWeek: number, enabled: boolean) {
    setFieldErrors(current => ({ ...current, hours: undefined, [`day${dayOfWeek}`]: undefined }))
    setConfig(current => {
      const hours = enabled
        ? [...current.hours, { dayOfWeek, open: '08:00', close: '20:00' }].sort((a, b) => a.dayOfWeek - b.dayOfWeek)
        : current.hours.filter(item => item.dayOfWeek !== dayOfWeek)
      return { ...current, hours }
    })
  }

  function updateHours(dayOfWeek: number, field: 'open' | 'close', value: string) {
    setFieldErrors(current => ({ ...current, [`day${dayOfWeek}`]: undefined }))
    setConfig(current => ({
      ...current,
      hours: current.hours.map(item => item.dayOfWeek === dayOfWeek ? { ...item, [field]: value } : item),
    }))
  }

  async function save() {
    setFailure(null)
    setNotice('')
    if (!storeId || !selectedStore) return
    const errors = validate(config)
    setFieldErrors(errors)
    if (errors.capacity) return document.getElementById('pickup-capacity')?.focus()
    const day = DAYS.find(value => errors[`day${value}`])
    if (day) return document.getElementById(`pickup-open-${day}`)?.focus()
    if (errors.hours) return document.getElementById(`pickup-day-${DAYS[0]}`)?.focus()
    try {
      await updateStore({
        variables: { id: storeId, input: { pickupConfig: config } },
        refetchQueries: [{ query: PickupStoreQuery, variables: { id: storeId } }],
        awaitRefetchQueries: true,
      })
      setNotice(t('pickupConfig.saved'))
    } catch (reason) {
      setFailure({ error: reason })
    }
  }

  const validateOnBlur = (field: keyof FieldErrors) => (event: FocusEvent) => {
    if (validatesOnBlur(event)) setFieldErrors(current => ({ ...current, [field]: validate(config)[field] }))
  }

  function timeForDay(day: number): PickupHours | undefined {
    return config.hours.find(item => item.dayOfWeek === day)
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <header>
        <h1 className="page-title">{t('pickupConfig.title')}</h1>
        <p className="mt-2 max-w-3xl text-sm text-body">{t('pickupConfig.description')}</p>
      </header>

      {notice && <p className="notice notice-positive" role="status">{notice}</p>}

      {storesLoading ? (
        <FormSkeleton label={t('pickupConfig.loadingStores')} />
      ) : !storeId ? (
        <EmptyState level="h2" title={t(stores.length === 0 ? 'pickupConfig.noStoresTitle' : 'pickupConfig.selectStoreTitle')} text={t(stores.length === 0 ? 'pickupConfig.noStoresText' : 'pickupConfig.selectStoreText')} />
      ) : query.loading && !query.data ? (
        <FormSkeleton label={t('pickupConfig.loading')} />
      ) : query.error && !query.data ? (
        <ErrorNotice error={query.error} operation="PickupStore" onRetry={() => void query.refetch()} />
      ) : !selectedStore ? (
        <p className="notice notice-negative" role="alert">{t('pickupConfig.storeUnavailable')}</p>
      ) : (
        <>
          {query.error && <div className="notice notice-warning" role="alert"><p>{t('pickupConfig.staleData')}</p><button className="btn-text" type="button" onClick={() => void query.refetch()}>{t('common.retry')}</button></div>}
          <section className="rounded-2xl border border-line bg-canvas p-4 sm:p-6" aria-labelledby="pickup-config-heading">
            <div className="mb-5">
              <p className="text-sm font-medium text-body">{store?.name ?? selectedStore.name}</p>
              <h2 id="pickup-config-heading" className="mt-1 text-title-small font-bold">{t('pickupConfig.settingsTitle')}</h2>
              <p className="mt-1 text-sm text-body">{t('pickupConfig.settingsDescription')}</p>
            </div>

            <div className="grid items-start gap-4 sm:grid-cols-2">
              <label className="flex min-h-11 items-start gap-3 text-sm font-medium sm:col-span-2">
                <input className="mt-1" type="checkbox" aria-label={t('pickupConfig.enabled')} checked={config.enabled} onChange={event => { setFieldErrors(current => ({ ...current, hours: undefined })); setConfig(current => ({ ...current, enabled: event.target.checked })) }} />
                <span>{t('pickupConfig.enabled')}<span className="mt-1 block font-normal text-body">{t('pickupConfig.enabledHint')}</span></span>
              </label>
              <label className="grid gap-2 text-sm font-medium">
                {t('pickupConfig.timeZone')}
                <select className="form-control" value={config.timeZone} onChange={event => setConfig(current => ({ ...current, timeZone: event.target.value }))}>
                  {TIME_ZONES.map(zone => <option key={zone} value={zone}>{zone.replaceAll('_', ' ')}</option>)}
                </select>
              </label>
              <label className="grid gap-2 text-sm font-medium">
                {t('pickupConfig.slotMinutes')}
                <select className="form-control" value={config.slotMinutes} onChange={event => setConfig(current => ({ ...current, slotMinutes: Number(event.target.value) }))}>
                  {Array.from({ length: 16 }, (_, index) => (index + 1) * 15).map(minutes => <option key={minutes} value={minutes}>{t('pickupConfig.minutes', { count: minutes })}</option>)}
                </select>
              </label>
              <div className="grid gap-2 text-sm">
                <label className="font-medium" htmlFor="pickup-capacity">{t('pickupConfig.capacity')}</label>
                <input
                  id="pickup-capacity"
                  className="form-control"
                  type="number"
                  min="1"
                  max="500"
                  step="1"
                  required
                  aria-invalid={fieldErrors.capacity ? true : undefined}
                  aria-describedby={fieldErrors.capacity ? 'pickup-capacity-error pickup-capacity-hint' : 'pickup-capacity-hint'}
                  value={config.capacityPerSlot}
                  onBlur={validateOnBlur('capacity')}
                  onChange={event => {
                    setFieldErrors(current => ({ ...current, capacity: undefined }))
                    setConfig(current => ({ ...current, capacityPerSlot: Number(event.target.value) }))
                  }}
                />
                {fieldErrors.capacity && <FieldError id="pickup-capacity-error">{t(`pickupConfig.${fieldErrors.capacity}`)}</FieldError>}
                <p id="pickup-capacity-hint" className="text-body">{t('pickupConfig.capacityHint')}</p>
              </div>
              <label className="grid gap-2 text-sm font-medium">
                {t('pickupConfig.leadTime')}
                <select className="form-control" value={config.leadMinutes} onChange={event => setConfig(current => ({ ...current, leadMinutes: Number(event.target.value) }))}>
                  {[0, 15, 30, 60, 120, 240, 480, 1440, 2880].map(minutes => <option key={minutes} value={minutes}>{t('pickupConfig.minutes', { count: minutes })}</option>)}
                </select>
              </label>
            </div>

            <fieldset className="mt-6">
              <legend className="font-bold">{t('pickupConfig.hoursTitle')}</legend>
              <p className="mb-4 mt-1 text-sm text-body">{t('pickupConfig.hoursDescription')}</p>
              {fieldErrors.hours && <p className="notice notice-negative mb-4" role="alert">{t(`pickupConfig.${fieldErrors.hours}`)}</p>}
              <div className="divide-y divide-line rounded-2xl border border-line">
                {DAYS.map(day => {
                  const hours = timeForDay(day)
                  const dayError = fieldErrors[`day${day}`]
                  const invalid = dayError ? { 'aria-invalid': true, 'aria-describedby': `pickup-day-${day}-error` } : {}
                  return (
                    <div key={day} className="grid gap-3 p-3 sm:grid-cols-[minmax(9rem,1fr)_minmax(8rem,0.6fr)_minmax(8rem,0.6fr)] sm:items-center">
                      <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
                        <input id={`pickup-day-${day}`} type="checkbox" checked={Boolean(hours)} onChange={event => setDay(day, event.target.checked)} />
                        {t(`pickupConfig.days.${day}`)}
                      </label>
                      {hours ? (
                        <>
                          <label className="flex items-center gap-2 text-sm text-body">{t('pickupConfig.opens')}<input id={`pickup-open-${day}`} className="form-control min-w-0" type="time" {...invalid} value={hours.open} onBlur={validateOnBlur(`day${day}`)} onChange={event => updateHours(day, 'open', event.target.value)} /></label>
                          <label className="flex items-center gap-2 text-sm text-body">{t('pickupConfig.closes')}<input className="form-control min-w-0" type="time" {...invalid} value={hours.close} onBlur={validateOnBlur(`day${day}`)} onChange={event => updateHours(day, 'close', event.target.value)} /></label>
                        </>
                      ) : <span className="text-sm text-body sm:col-span-2">{t('pickupConfig.closed')}</span>}
                      {dayError && <div className="sm:col-span-3" role="alert"><FieldError id={`pickup-day-${day}-error`}>{t(`pickupConfig.${dayError}`)}</FieldError></div>}
                    </div>
                  )
                })}
              </div>
            </fieldset>

            {failure && <ErrorNotice className="mt-6" error={failure.error} operation="UpdateStore" />}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button className="btn-primary" type="button" disabled={saving || (query.loading && !query.data)} onClick={() => void save()}>
                {saving ? t('pickupConfig.saving') : t('pickupConfig.save')}
              </button>
              <span className="text-sm text-body">{t('pickupConfig.validationHint')}</span>
            </div>
          </section>
        </>
      )}
    </div>
  )
}

export default PickupConfigPage
