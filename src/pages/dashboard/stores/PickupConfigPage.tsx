import { useMutation, useQuery } from '@apollo/client/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCurrentStore } from '../../../dashboard/useCurrentStore'
import { errorMessage } from '../../../graphql/errors'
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
  const [error, setError] = useState('')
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
    setConfig(current => {
      const hours = enabled
        ? [...current.hours, { dayOfWeek, open: '08:00', close: '20:00' }].sort((a, b) => a.dayOfWeek - b.dayOfWeek)
        : current.hours.filter(item => item.dayOfWeek !== dayOfWeek)
      return { ...current, hours }
    })
  }

  function updateHours(dayOfWeek: number, field: 'open' | 'close', value: string) {
    setConfig(current => ({
      ...current,
      hours: current.hours.map(item => item.dayOfWeek === dayOfWeek ? { ...item, [field]: value } : item),
    }))
  }

  async function save() {
    setError('')
    setNotice('')
    if (!storeId || !selectedStore) return
    if (config.enabled && config.hours.length === 0) {
      setError(t('pickupConfig.hoursRequired'))
      return
    }
    if (config.hours.some(({ open, close }) => open >= close)) {
      setError(t('pickupConfig.invalidHours'))
      return
    }
    try {
      await updateStore({
        variables: { id: storeId, input: { pickupConfig: config } },
        refetchQueries: [{ query: PickupStoreQuery, variables: { id: storeId } }],
        awaitRefetchQueries: true,
      })
      setNotice(t('pickupConfig.saved'))
    } catch (reason) {
      setError(errorMessage(reason))
    }
  }

  function timeForDay(day: number): PickupHours | undefined {
    return config.hours.find(item => item.dayOfWeek === day)
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold">{t('pickupConfig.title')}</h1>
        <p className="mt-2 max-w-3xl text-sm text-(--pickaroo-muted)">{t('pickupConfig.description')}</p>
      </header>

      {error && <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900" role="alert">{error}</p>}
      {notice && <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900" role="status">{notice}</p>}

      {storesLoading ? (
        <p className="state-box" role="status">{t('pickupConfig.loadingStores')}</p>
      ) : !storeId ? (
        <section className="state-box" aria-labelledby="pickup-config-select-store">
          <h2 id="pickup-config-select-store" className="font-semibold">{stores.length === 0 ? t('pickupConfig.noStoresTitle') : t('pickupConfig.selectStoreTitle')}</h2>
          <p className="mt-1">{stores.length === 0 ? t('pickupConfig.noStoresText') : t('pickupConfig.selectStoreText')}</p>
        </section>
      ) : query.loading && !query.data ? (
        <p className="state-box" role="status">{t('pickupConfig.loading')}</p>
      ) : query.error && !query.data ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900" role="alert">
          <p>{errorMessage(query.error)}</p>
          <button className="mt-2 font-medium underline" type="button" onClick={() => void query.refetch()}>{t('pickupConfig.retry')}</button>
        </div>
      ) : !selectedStore ? (
        <section className="state-box" role="alert"><h2 className="font-semibold">{t('pickupConfig.storeUnavailable')}</h2></section>
      ) : (
        <>
          {query.error && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950" role="alert"><p>{t('pickupConfig.staleData')}</p><button className="mt-2 font-medium underline" type="button" onClick={() => void query.refetch()}>{t('pickupConfig.retry')}</button></div>}
          <section className="rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4 sm:p-6" aria-labelledby="pickup-config-heading">
            <div className="mb-5">
              <p className="text-sm font-medium text-(--pickaroo-muted)">{store?.name ?? selectedStore.name}</p>
              <h2 id="pickup-config-heading" className="mt-1 text-lg font-semibold">{t('pickupConfig.settingsTitle')}</h2>
              <p className="mt-1 text-sm text-(--pickaroo-muted)">{t('pickupConfig.settingsDescription')}</p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <label className="flex items-start gap-3 rounded-xl bg-(--pickaroo-page) p-4 text-sm font-medium sm:col-span-2">
                <input className="mt-1" type="checkbox" aria-label={t('pickupConfig.enabled')} checked={config.enabled} onChange={event => setConfig(current => ({ ...current, enabled: event.target.checked }))} />
                <span>{t('pickupConfig.enabled')}<span className="mt-1 block font-normal text-(--pickaroo-muted)">{t('pickupConfig.enabledHint')}</span></span>
              </label>
              <label className="flex flex-col gap-1 text-sm font-medium">
                {t('pickupConfig.timeZone')}
                <select className="form-control" value={config.timeZone} onChange={event => setConfig(current => ({ ...current, timeZone: event.target.value }))}>
                  {TIME_ZONES.map(zone => <option key={zone} value={zone}>{zone.replaceAll('_', ' ')}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm font-medium">
                {t('pickupConfig.slotMinutes')}
                <select className="form-control" value={config.slotMinutes} onChange={event => setConfig(current => ({ ...current, slotMinutes: Number(event.target.value) }))}>
                  {Array.from({ length: 16 }, (_, index) => (index + 1) * 15).map(minutes => <option key={minutes} value={minutes}>{t('pickupConfig.minutes', { count: minutes })}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm font-medium">
                {t('pickupConfig.capacity')}
                <input className="form-control" aria-label={t('pickupConfig.capacity')} type="number" min="1" max="500" step="1" required value={config.capacityPerSlot} onChange={event => setConfig(current => ({ ...current, capacityPerSlot: Number(event.target.value) }))} />
                <span className="text-xs font-normal text-(--pickaroo-muted)">{t('pickupConfig.capacityHint')}</span>
              </label>
              <label className="flex flex-col gap-1 text-sm font-medium">
                {t('pickupConfig.leadTime')}
                <select className="form-control" value={config.leadMinutes} onChange={event => setConfig(current => ({ ...current, leadMinutes: Number(event.target.value) }))}>
                  {[0, 15, 30, 60, 120, 240, 480, 1440, 2880].map(minutes => <option key={minutes} value={minutes}>{t('pickupConfig.minutes', { count: minutes })}</option>)}
                </select>
              </label>
            </div>

            <fieldset className="mt-6">
              <legend className="text-base font-medium">{t('pickupConfig.hoursTitle')}</legend>
              <p className="mb-4 mt-1 text-sm text-(--pickaroo-muted)">{t('pickupConfig.hoursDescription')}</p>
              <div className="divide-y divide-(--pickaroo-border) rounded-xl border border-(--pickaroo-border)">
                {DAYS.map(day => {
                  const hours = timeForDay(day)
                  return (
                    <div key={day} className="grid gap-3 p-3 sm:grid-cols-[minmax(9rem,1fr)_minmax(8rem,0.6fr)_minmax(8rem,0.6fr)] sm:items-center">
                      <label className="flex items-center gap-3 text-sm font-medium">
                        <input type="checkbox" checked={Boolean(hours)} onChange={event => setDay(day, event.target.checked)} />
                        {t(`pickupConfig.days.${day}`)}
                      </label>
                      {hours ? (
                        <>
                          <label className="flex items-center gap-2 text-sm text-(--pickaroo-muted)">{t('pickupConfig.opens')}<input className="form-control min-w-0" type="time" value={hours.open} onChange={event => updateHours(day, 'open', event.target.value)} /></label>
                          <label className="flex items-center gap-2 text-sm text-(--pickaroo-muted)">{t('pickupConfig.closes')}<input className="form-control min-w-0" type="time" value={hours.close} onChange={event => updateHours(day, 'close', event.target.value)} /></label>
                        </>
                      ) : <span className="text-sm text-(--pickaroo-muted) sm:col-span-2">{t('pickupConfig.closed')}</span>}
                    </div>
                  )
                })}
              </div>
            </fieldset>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button className="btn-brand disabled:opacity-60" type="button" disabled={saving || (query.loading && !query.data)} onClick={() => void save()}>
                {saving ? t('pickupConfig.saving') : t('pickupConfig.save')}
              </button>
              <span className="text-xs text-(--pickaroo-muted)">{t('pickupConfig.validationHint')}</span>
            </div>
          </section>
        </>
      )}
    </div>
  )
}

export default PickupConfigPage
