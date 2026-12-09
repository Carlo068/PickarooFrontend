import { useTranslation } from 'react-i18next'
import { MEXICAN_STATES } from '../../../storeApplication/catalogs'
import type { AddressForm, ApplicationForm, ApplicationView } from '../../../storeApplication/form'
import { SelectField, TextField } from '../fields'

export interface StepProps {
  form: ApplicationForm
  /** Applies a change to a copy of the form. */
  update: (change: (draft: ApplicationForm) => void) => void
  view: ApplicationView | null
}

/** Street address fields; `prefix` is the API path of the address (`company.fiscalAddress`, `branches[0].address`). */
export function AddressFields({ prefix, value, onChange }: { prefix: string; value: AddressForm; onChange: (change: Partial<AddressForm>) => void }) {
  const { t } = useTranslation()
  const states = MEXICAN_STATES.map(state => ({ value: state.code, label: t(`storeApplication.states.${state.code}`) }))
    .sort((a, b) => a.label.localeCompare(b.label))
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <TextField className="sm:col-span-2" path={`${prefix}.street`} label={t('storeApplication.fields.street')} value={value.street} onChange={street => onChange({ street })} autoComplete="address-line1" maxLength={120} required />
    <TextField path={`${prefix}.exteriorNumber`} label={t('storeApplication.fields.exteriorNumber')} value={value.exteriorNumber} onChange={exteriorNumber => onChange({ exteriorNumber })} maxLength={20} required />
    <TextField path={`${prefix}.interiorNumber`} label={t('storeApplication.fields.interiorNumber')} value={value.interiorNumber} onChange={interiorNumber => onChange({ interiorNumber })} maxLength={20} />
    <TextField path={`${prefix}.neighborhood`} label={t('storeApplication.fields.neighborhood')} value={value.neighborhood} onChange={neighborhood => onChange({ neighborhood })} maxLength={120} required />
    <TextField path={`${prefix}.municipality`} label={t('storeApplication.fields.municipality')} value={value.municipality} onChange={municipality => onChange({ municipality })} autoComplete="address-level2" maxLength={120} required />
    <SelectField path={`${prefix}.state`} label={t('storeApplication.fields.state')} value={value.state} onChange={state => onChange({ state })} options={states} placeholder={t('storeApplication.choose')} required />
    <TextField path={`${prefix}.postalCode`} label={t('storeApplication.fields.postalCode')} value={value.postalCode} onChange={postalCode => onChange({ postalCode })} inputMode="numeric" autoComplete="postal-code" maxLength={5} hint={t('storeApplication.hints.postalCode')} required />
  </div>
}
