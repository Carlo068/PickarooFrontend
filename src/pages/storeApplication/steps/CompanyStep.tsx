import { useTranslation } from 'react-i18next'
import { taxRegimesFor } from '../../../storeApplication/catalogs'
import { FieldGroup, SelectField, TextField } from '../fields'
import { AddressFields } from './shared'
import type { StepProps } from './shared'

export default function CompanyStep({ form, update, view }: StepProps) {
  const { t } = useTranslation()
  const company = form.company
  const isMoral = company.personType === 'MORAL'
  const regimes = taxRegimesFor(company.personType).map(regime => ({ value: regime.code, label: `${regime.code} · ${t(`storeApplication.taxRegimes.${regime.code}`)}` }))
  const deed = company.incorporationDeed
  // Documents only a persona moral has: saving as persona física deletes the ones already uploaded.
  const moralDocuments = company.personType === 'FISICA'
    ? (view?.documents ?? []).filter(slot => slot.status === 'UPLOADED' && (slot.kind === 'INCORPORATION_DEED' || slot.kind === 'POWER_OF_ATTORNEY'))
    : []
  return <>
    <FieldGroup legend={t('storeApplication.company.personTypeLegend')} path="company.personType">
      <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
        {(['FISICA', 'MORAL'] as const).map(type => <label key={type} className="flex items-center gap-2">
          <input type="radio" name="sa-person-type" className="h-4 w-4 accent-(--pickaroo-orange)" value={type} checked={company.personType === type}
            onChange={() => update(draft => {
              draft.company.personType = type
              // A regime of the other person type no longer applies.
              if (!taxRegimesFor(type).some(regime => regime.code === draft.company.taxRegime)) draft.company.taxRegime = ''
            })} />
          {t(`storeApplication.personTypes.${type}`)}
        </label>)}
      </div>
      {moralDocuments.length > 0 && <p role="status" className="rounded-lg border border-amber-600 p-2 text-sm">
        {t('storeApplication.company.documentsWillDrop', { documents: moralDocuments.map(slot => t(`storeApplication.documentKinds.${slot.kind}`)).join(', ') })}
      </p>}
    </FieldGroup>
    <FieldGroup legend={t('storeApplication.company.identityLegend')}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <TextField path="company.legalName" label={t(isMoral ? 'storeApplication.fields.legalNameMoral' : 'storeApplication.fields.legalNameFisica')}
          value={company.legalName} onChange={v => update(d => { d.company.legalName = v })} maxLength={200} required />
        <TextField path="company.tradeName" label={t('storeApplication.fields.tradeName')} value={company.tradeName} onChange={v => update(d => { d.company.tradeName = v })} maxLength={120} required />
        <TextField path="company.rfc" label={t('storeApplication.fields.rfc')} value={company.rfc} onChange={v => update(d => { d.company.rfc = v.toUpperCase() })}
          maxLength={13} hint={t(isMoral ? 'storeApplication.hints.rfcMoral' : 'storeApplication.hints.rfcFisica')} required />
        <SelectField path="company.taxRegime" label={t('storeApplication.fields.taxRegime')} value={company.taxRegime} onChange={v => update(d => { d.company.taxRegime = v })}
          options={regimes} placeholder={t(company.personType ? 'storeApplication.choose' : 'storeApplication.company.choosePersonTypeFirst')} required />
        <TextField path="company.invoiceEmail" label={t('storeApplication.fields.invoiceEmail')} type="email" inputMode="email" value={company.invoiceEmail}
          onChange={v => update(d => { d.company.invoiceEmail = v })} autoComplete="email" required />
        <TextField path="company.scianCode" label={t('storeApplication.fields.scianCode')} inputMode="numeric" value={company.scianCode}
          onChange={v => update(d => { d.company.scianCode = v })} maxLength={6} hint={t('storeApplication.hints.scianCode')} required />
        <TextField path="company.website" label={t('storeApplication.fields.website')} type="url" inputMode="url" value={company.website}
          onChange={v => update(d => { d.company.website = v })} hint={t('storeApplication.hints.optional')} />
        <TextField path="company.socialLinks" label={t('storeApplication.fields.socialLinks')} multiline value={company.socialLinks}
          onChange={v => update(d => { d.company.socialLinks = v })} hint={t('storeApplication.hints.socialLinks')} />
      </div>
    </FieldGroup>
    <FieldGroup legend={t('storeApplication.company.fiscalAddressLegend')} path="company.fiscalAddress">
      <AddressFields prefix="company.fiscalAddress" value={company.fiscalAddress} onChange={change => update(d => { Object.assign(d.company.fiscalAddress, change) })} />
    </FieldGroup>
    {isMoral && <FieldGroup legend={t('storeApplication.company.deedLegend')} path="company.incorporationDeed" description={t('storeApplication.company.deedHelp')}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <TextField path="company.incorporationDeed.deedNumber" label={t('storeApplication.fields.deedNumber')} value={deed.deedNumber} onChange={v => update(d => { d.company.incorporationDeed.deedNumber = v })} maxLength={40} required />
        <TextField path="company.incorporationDeed.date" label={t('storeApplication.fields.date')} type="date" value={deed.date} onChange={v => update(d => { d.company.incorporationDeed.date = v })} required />
        <TextField path="company.incorporationDeed.notaryName" label={t('storeApplication.fields.notaryName')} value={deed.notaryName} onChange={v => update(d => { d.company.incorporationDeed.notaryName = v })} maxLength={120} required />
        <TextField path="company.incorporationDeed.notaryNumber" label={t('storeApplication.fields.notaryNumber')} value={deed.notaryNumber} onChange={v => update(d => { d.company.incorporationDeed.notaryNumber = v })} maxLength={10} required />
        <TextField path="company.incorporationDeed.mercantileFolio" label={t('storeApplication.fields.mercantileFolio')} value={deed.mercantileFolio} onChange={v => update(d => { d.company.incorporationDeed.mercantileFolio = v })} maxLength={40} required />
      </div>
    </FieldGroup>}
  </>
}
