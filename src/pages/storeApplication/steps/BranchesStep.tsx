import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LIMITS, SANITARY_PERMIT_TYPES } from '../../../storeApplication/catalogs'
import { fieldId } from '../../../storeApplication/errors'
import { emptyBranch, removeBranch } from '../../../storeApplication/form'
import type { BranchForm } from '../../../storeApplication/form'
import { buttonClass, inputClass, useFieldA11y } from '../fieldContext'
import { CheckboxField, FieldGroup, SelectField, TextField } from '../fields'
import { AddressFields } from './shared'
import type { StepProps } from './shared'

/** One opening interval per day. Errors use the API path `weeklySchedule[j]`, j counting only the open days. */
function ScheduleEditor({ index, branch, update }: { index: number; branch: BranchForm; update: StepProps['update'] }) {
  const { t } = useTranslation()
  return <FieldGroup legend={t('storeApplication.branches.scheduleLegend')} path={`branches[${index}].weeklySchedule`} description={t('storeApplication.branches.scheduleHelp')}>
    <ul className="flex flex-col gap-2">
      {branch.schedule.map((day, d) => <ScheduleDay key={day.day} index={index} dayIndex={d} branch={branch} update={update}
        openIndex={day.open ? branch.schedule.slice(0, d).filter(earlier => earlier.open).length : null} />)}
    </ul>
  </FieldGroup>
}

function ScheduleDay({ index, dayIndex, openIndex, branch, update }: { index: number; dayIndex: number; openIndex: number | null; branch: BranchForm; update: StepProps['update'] }) {
  const { t } = useTranslation()
  const day = branch.schedule[dayIndex]
  const dayName = t(`storeApplication.days.${day.day}`)
  // The interval inputs take the error of this day's position among the open days.
  const field = useFieldA11y(`branches[${index}].weeklySchedule[${openIndex ?? 'closed'}]`)
  const set = (change: Partial<typeof day>) => update(d => { Object.assign(d.branches[index].schedule[dayIndex], change) })
  const toggleId = `${fieldId(`branches[${index}]`)}-day-${day.day}`
  return <li className="flex flex-wrap items-center gap-x-4 gap-y-1">
    <span className="flex w-36 items-center gap-2">
      <input id={toggleId} type="checkbox" className="h-4 w-4 accent-(--pickaroo-orange)" checked={day.open} onChange={e => set({ open: e.target.checked })} />
      <label htmlFor={toggleId}>{t('storeApplication.branches.openOn', { day: dayName })}</label>
    </span>
    {day.open && <span className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor={field.id}>{t('storeApplication.branches.opensAt', { day: dayName })}</label>
      <input {...field.inputProps} type="time" className={`${inputClass} w-32`} value={day.from} onChange={e => { field.clear(); set({ from: e.target.value }) }} />
      <span aria-hidden="true">–</span>
      <label className="sr-only" htmlFor={`${field.id}-close`}>{t('storeApplication.branches.closesAt', { day: dayName })}</label>
      <input id={`${field.id}-close`} type="time" className={`${inputClass} w-32`} aria-invalid={field.inputProps['aria-invalid']} aria-describedby={field.inputProps['aria-describedby']}
        value={day.to} onChange={e => { field.clear(); set({ to: e.target.value }) }} />
    </span>}
    {field.message && <small id={field.errorId ?? undefined} className="w-full text-red-700">{field.message}</small>}
  </li>
}

function BranchFields({ index, branch, update, canRemove, onRemove, hasDocuments }: { index: number; branch: BranchForm; update: StepProps['update']; canRemove: boolean; onRemove: () => void; hasDocuments: boolean }) {
  const { t } = useTranslation()
  const p = `branches[${index}]`
  const [locating, setLocating] = useState<'idle' | 'busy' | 'failed'>('idle')
  const set = (change: (b: BranchForm) => void) => update(d => change(d.branches[index]))
  const canLocate = typeof navigator !== 'undefined' && 'geolocation' in navigator

  function locate() {
    setLocating('busy')
    navigator.geolocation.getCurrentPosition(
      position => {
        set(b => { b.address.lat = position.coords.latitude.toFixed(6); b.address.lng = position.coords.longitude.toFixed(6) })
        setLocating('idle')
      },
      () => setLocating('failed'),
      { timeout: 10_000 },
    )
  }

  return <FieldGroup legend={t('storeApplication.branches.branchLegend', { number: index + 1 })} path={p}>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <TextField path={`${p}.name`} label={t('storeApplication.fields.branches_name')} value={branch.name} onChange={v => set(b => { b.name = v })} maxLength={120} required />
      <TextField path={`${p}.phone`} label={t('storeApplication.fields.branches_phone')} type="tel" inputMode="tel" value={branch.phone} onChange={v => set(b => { b.phone = v })} hint={t('storeApplication.hints.phone')} required />
    </div>
    <FieldGroup legend={t('storeApplication.branches.addressLegend')} path={`${p}.address`}>
      <AddressFields prefix={`${p}.address`} value={branch.address} onChange={change => set(b => { Object.assign(b.address, change) })} />
      <p className="text-sm text-(--pickaroo-muted)">{t('storeApplication.branches.locationHelp')}</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <TextField path={`${p}.address.lat`} label={t('storeApplication.fields.lat')} inputMode="decimal" value={branch.address.lat} onChange={v => set(b => { b.address.lat = v })} required />
        <TextField path={`${p}.address.lng`} label={t('storeApplication.fields.lng')} inputMode="decimal" value={branch.address.lng} onChange={v => set(b => { b.address.lng = v })} required />
      </div>
      {canLocate && <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={buttonClass} disabled={locating === 'busy'} onClick={locate}>{t(locating === 'busy' ? 'storeApplication.branches.locating' : 'storeApplication.branches.useLocation')}</button>
        {locating === 'failed' && <span role="status" className="text-sm text-red-700">{t('storeApplication.branches.locationFailed')}</span>}
      </div>}
    </FieldGroup>
    <ScheduleEditor index={index} branch={branch} update={update} />
    <FieldGroup legend={t('storeApplication.branches.servicesLegend')}>
      <CheckboxField path={`${p}.pickupEnabled`} label={t('storeApplication.fields.pickupEnabled')} checked={branch.pickupEnabled} onChange={v => set(b => { b.pickupEnabled = v })} />
      <CheckboxField path={`${p}.deliveryEnabled`} label={t('storeApplication.fields.deliveryEnabled')} checked={branch.deliveryEnabled} onChange={v => set(b => { b.deliveryEnabled = v })} />
      {branch.deliveryEnabled && <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <TextField path={`${p}.deliveryFee`} label={t('storeApplication.fields.deliveryFee')} inputMode="decimal" value={branch.deliveryFee} onChange={v => set(b => { b.deliveryFee = v })} hint={t('storeApplication.hints.money')} required />
        <TextField path={`${p}.freeDeliveryThreshold`} label={t('storeApplication.fields.freeDeliveryThreshold')} inputMode="decimal" value={branch.freeDeliveryThreshold} onChange={v => set(b => { b.freeDeliveryThreshold = v })} hint={t('storeApplication.hints.optional')} />
      </div>}
    </FieldGroup>
    <FieldGroup legend={t('storeApplication.branches.permitLegend')} path={`${p}.sanitaryPermit`} description={t('storeApplication.branches.permitHelp')}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SelectField path={`${p}.sanitaryPermit.type`} label={t('storeApplication.fields.sanitaryPermit_type')} value={branch.sanitaryPermit.type} onChange={v => set(b => { b.sanitaryPermit.type = v })}
          options={SANITARY_PERMIT_TYPES.map(type => ({ value: type, label: t(`storeApplication.permitTypes.${type}`) }))} placeholder={t('storeApplication.choose')} required />
        <TextField path={`${p}.sanitaryPermit.number`} label={t('storeApplication.fields.sanitaryPermit_number')} value={branch.sanitaryPermit.number} onChange={v => set(b => { b.sanitaryPermit.number = v })} maxLength={60} required />
      </div>
    </FieldGroup>
    {canRemove && hasDocuments && <p id={`${fieldId(p)}-remove-note`} className="text-sm text-(--pickaroo-muted)">{t('storeApplication.branches.removeDropsDocuments')}</p>}
    {canRemove && <button type="button" className={`${buttonClass} self-start text-red-700`} onClick={onRemove}
      aria-describedby={hasDocuments ? `${fieldId(p)}-remove-note` : undefined}>{t('storeApplication.branches.remove', { number: index + 1 })}</button>}
  </FieldGroup>
}

export default function BranchesStep({ form, update, view }: StepProps) {
  const { t } = useTranslation()
  // After adding or removing an item, focus moves (once the list re-renders) to the new item or the add button.
  const [focusTarget, setFocus] = useState<{ id: string; n: number } | null>(null)
  useEffect(() => {
    if (focusTarget) document.getElementById(focusTarget.id)?.focus()
  }, [focusTarget])
  const setFocusTarget = (id: string) => setFocus(current => ({ id, n: (current?.n ?? 0) + 1 }))

  return <>
    <FieldGroup legend={t('storeApplication.branches.listLegend', { count: form.branches.length })} path="branches" description={t('storeApplication.branches.limits', { max: LIMITS.branchesMax })}>
      {form.branches.map((branch, i) => <BranchFields key={i} index={i} branch={branch} update={update} canRemove={form.branches.length > LIMITS.branchesMin}
        hasDocuments={(view?.documents ?? []).some(slot => slot.branchIndex === i && slot.status === 'UPLOADED')}
        onRemove={() => { update(d => { Object.assign(d, removeBranch(d, i)) }); setFocusTarget('sa-add-branch') }} />)}
      {form.branches.length < LIMITS.branchesMax && <button id="sa-add-branch" type="button" className={`${buttonClass} self-start`}
        onClick={() => { update(d => { d.branches.push(emptyBranch()) }); setFocusTarget(fieldId(`branches[${form.branches.length}].name`)) }}>{t('storeApplication.branches.add')}</button>}
    </FieldGroup>
  </>
}
