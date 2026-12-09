import { useTranslation } from 'react-i18next'
import { ID_DOCUMENT_TYPES } from '../../../storeApplication/catalogs'
import { FieldGroup, SelectField, TextField } from '../fields'
import type { StepProps } from './shared'

export default function RepresentativeStep({ form, update, view }: StepProps) {
  const { t } = useTranslation()
  const rep = form.legalRepresentative
  const isMoral = form.company.personType === 'MORAL'
  const storedId = view?.legalRepresentative?.idDocument?.numberMasked
  const power = rep.powerOfAttorney
  return <>
    <FieldGroup legend={t('storeApplication.representative.personLegend')}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField path="legalRepresentative.firstName" label={t('storeApplication.fields.firstName')} value={rep.firstName} onChange={v => update(d => { d.legalRepresentative.firstName = v })} autoComplete="given-name" maxLength={80} required />
        <TextField path="legalRepresentative.lastName" label={t('storeApplication.fields.lastName')} value={rep.lastName} onChange={v => update(d => { d.legalRepresentative.lastName = v })} autoComplete="family-name" maxLength={80} required />
        <TextField path="legalRepresentative.secondLastName" label={t('storeApplication.fields.secondLastName')} value={rep.secondLastName} onChange={v => update(d => { d.legalRepresentative.secondLastName = v })} maxLength={80} hint={t('storeApplication.hints.optional')} />
        <TextField path="legalRepresentative.position" label={t('storeApplication.fields.position')} value={rep.position} onChange={v => update(d => { d.legalRepresentative.position = v })} maxLength={80} required />
        <TextField path="legalRepresentative.curp" label={t('storeApplication.fields.curp')} value={rep.curp} onChange={v => update(d => { d.legalRepresentative.curp = v.toUpperCase() })} maxLength={18} hint={t('storeApplication.hints.curp')} required />
        <TextField path="legalRepresentative.birthDate" label={t('storeApplication.fields.birthDate')} type="date" value={rep.birthDate} onChange={v => update(d => { d.legalRepresentative.birthDate = v })} autoComplete="bday" hint={t('storeApplication.hints.birthDate')} required />
        <TextField path="legalRepresentative.mobilePhone" label={t('storeApplication.fields.mobilePhone')} type="tel" inputMode="tel" value={rep.mobilePhone} onChange={v => update(d => { d.legalRepresentative.mobilePhone = v })} autoComplete="tel-national" hint={t('storeApplication.hints.phone')} required />
        <TextField path="legalRepresentative.email" label={t('storeApplication.fields.representativeEmail')} value={view?.applicantEmail ?? ''} onChange={() => {}} readOnly hint={t('storeApplication.hints.verifiedEmail')} />
      </div>
    </FieldGroup>
    <FieldGroup legend={t('storeApplication.representative.idLegend')}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SelectField path="legalRepresentative.idDocument.type" label={t('storeApplication.fields.idDocument_type')} value={rep.idDocument.type} onChange={v => update(d => { d.legalRepresentative.idDocument.type = v })}
          options={ID_DOCUMENT_TYPES.map(type => ({ value: type, label: t(`storeApplication.idTypes.${type}`) }))} placeholder={t('storeApplication.choose')} required />
        <TextField path="legalRepresentative.idDocument.number" label={t('storeApplication.fields.idDocument_number')} value={rep.idDocument.number} onChange={v => update(d => { d.legalRepresentative.idDocument.number = v.toUpperCase() })} maxLength={20}
          hint={storedId ? t('storeApplication.hints.storedSecret', { masked: storedId }) : t('storeApplication.hints.idNumber')} required={!storedId} />
      </div>
    </FieldGroup>
    {isMoral && <FieldGroup legend={t('storeApplication.representative.powerLegend')} path="legalRepresentative.powerOfAttorney" description={t('storeApplication.representative.powerHelp')}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField path="legalRepresentative.powerOfAttorney.deedNumber" label={t('storeApplication.fields.deedNumber')} value={power.deedNumber} onChange={v => update(d => { d.legalRepresentative.powerOfAttorney.deedNumber = v })} maxLength={40} required />
        <TextField path="legalRepresentative.powerOfAttorney.date" label={t('storeApplication.fields.date')} type="date" value={power.date} onChange={v => update(d => { d.legalRepresentative.powerOfAttorney.date = v })} required />
        <TextField path="legalRepresentative.powerOfAttorney.notaryName" label={t('storeApplication.fields.notaryName')} value={power.notaryName} onChange={v => update(d => { d.legalRepresentative.powerOfAttorney.notaryName = v })} maxLength={120} required />
      </div>
    </FieldGroup>}
  </>
}
