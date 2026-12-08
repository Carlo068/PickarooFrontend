import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { CONSENTS } from '../../../storeApplication/catalogs'
import { consentVersions } from '../../../storeApplication/form'
import type { StepId } from '../../../storeApplication/validation'
import { buttonClass } from '../fieldContext'
import { CheckboxField, FieldGroup } from '../fields'
import type { StepProps } from './shared'

function Section({ title, step, onEdit, children }: { title: string; step: StepId; onEdit: (step: StepId) => void; children: ReactNode }) {
  const { t } = useTranslation()
  return <section className="flex flex-col gap-2 rounded-xl border border-(--pickaroo-border) p-4" aria-label={title}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold">{title}</h3>
      <button type="button" className={buttonClass} onClick={() => onEdit(step)}>{t('storeApplication.review.edit', { section: title })}</button>
    </div>
    <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-[minmax(0,12rem)_1fr]">{children}</dl>
  </section>
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  const { t } = useTranslation()
  return <>
    <dt className="text-(--pickaroo-muted)">{label}</dt>
    <dd className="min-w-0 break-words">{value || <em>{t('storeApplication.review.missing')}</em>}</dd>
  </>
}

export default function ReviewStep({ form, update, view, onEdit }: StepProps & { onEdit: (step: StepId) => void }) {
  const { t } = useTranslation()
  const { company, legalRepresentative: rep, bank } = form
  const address = company.fiscalAddress
  const versions = consentVersions(view)
  const fullAddress = (a: typeof address) => [a.street, a.exteriorNumber, a.interiorNumber, a.neighborhood, a.municipality, a.state && t(`storeApplication.states.${a.state}`), a.postalCode].filter(Boolean).join(', ')
  return <>
    <Section title={t('storeApplication.steps.company.title')} step="company" onEdit={onEdit}>
      <Row label={t('storeApplication.review.personType')} value={company.personType && t(`storeApplication.personTypes.${company.personType}`)} />
      <Row label={t(company.personType === 'MORAL' ? 'storeApplication.fields.legalNameMoral' : 'storeApplication.fields.legalNameFisica')} value={company.legalName} />
      <Row label={t('storeApplication.fields.tradeName')} value={company.tradeName} />
      <Row label={t('storeApplication.fields.rfc')} value={company.rfc} />
      <Row label={t('storeApplication.fields.taxRegime')} value={company.taxRegime && `${company.taxRegime} · ${t(`storeApplication.taxRegimes.${company.taxRegime}`)}`} />
      <Row label={t('storeApplication.company.fiscalAddressLegend')} value={fullAddress(address)} />
      <Row label={t('storeApplication.fields.invoiceEmail')} value={company.invoiceEmail} />
    </Section>
    <Section title={t('storeApplication.steps.representative.title')} step="representative" onEdit={onEdit}>
      <Row label={t('storeApplication.review.name')} value={[rep.firstName, rep.lastName, rep.secondLastName].filter(Boolean).join(' ')} />
      <Row label={t('storeApplication.fields.curp')} value={rep.curp} />
      <Row label={t('storeApplication.fields.mobilePhone')} value={rep.mobilePhone} />
      <Row label={t('storeApplication.fields.idDocument_number')} value={rep.idDocument.number ? `****${rep.idDocument.number.slice(-4)}` : view?.legalRepresentative?.idDocument?.numberMasked} />
    </Section>
    <Section title={t('storeApplication.steps.branches.title')} step="branches" onEdit={onEdit}>
      {form.branches.map((branch, i) => <Row key={i} label={branch.name || t('storeApplication.branches.branchLegend', { number: i + 1 })} value={fullAddress(branch.address)} />)}
    </Section>
    <Section title={t('storeApplication.steps.bank.title')} step="bank" onEdit={onEdit}>
      <Row label={t('storeApplication.fields.clabe')} value={bank.clabe ? `****${bank.clabe.slice(-4)}` : view?.bank?.clabeMasked} />
      <Row label={t('storeApplication.review.resolvedBank')} value={view?.bank?.resolvedBank?.name} />
      <Row label={t('storeApplication.fields.accountHolder')} value={bank.accountHolder} />
    </Section>
    <Section title={t('storeApplication.steps.employees.title')} step="employees" onEdit={onEdit}>
      {form.employees.length
        ? form.employees.map((employee, i) => <Row key={i} label={employee.name || t('storeApplication.employees.employeeLegend', { number: i + 1 })} value={employee.role && t(`storeApplication.roles.${employee.role}`)} />)
        : <Row label={t('storeApplication.steps.employees.title')} value={t('storeApplication.employees.none')} />}
    </Section>
    <Section title={t('storeApplication.steps.documents.title')} step="documents" onEdit={onEdit}>
      <Row label={t('storeApplication.review.documentsRequired')} value={t('storeApplication.review.documentsCount', {
        uploaded: (view?.documents ?? []).filter(slot => slot.required && slot.status === 'UPLOADED').length,
        total: (view?.documents ?? []).filter(slot => slot.required).length,
      })} />
    </Section>
    <FieldGroup legend={t('storeApplication.review.consentsLegend')} description={t('storeApplication.review.consentsHelp')}>
      {CONSENTS.map(consent => <CheckboxField key={consent.field} path={`consents.${consent.field}`} checked={form.consents[consent.field]}
        onChange={checked => update(d => { d.consents[consent.field] = checked })}
        label={<>
          {t(`storeApplication.consents.${consent.field}`)}{' '}
          <Link className="text-(--pickaroo-orange) underline" to={`/legal/${consent.slug}`} target="_blank" rel="noopener">{t('storeApplication.review.readText')}</Link>
          {versions[consent.field] && <small className="block text-(--pickaroo-muted)">{t('storeApplication.review.version', { version: versions[consent.field] })}</small>}
        </>} />)}
    </FieldGroup>
  </>
}
