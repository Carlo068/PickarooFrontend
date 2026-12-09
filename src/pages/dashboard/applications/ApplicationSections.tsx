import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDateTime, formatDay } from '../../../applicationReview/helpers'
import type { ApplicationReviewDetailFragment } from '../../../gql/graphql'
import { formatMoney } from '../../../format'

type Review = ApplicationReviewDetailFragment
type Address = { street?: string | null; exteriorNumber?: string | null; interiorNumber?: string | null; neighborhood?: string | null; municipality?: string | null; state?: string | null; postalCode?: string | null } | null | undefined

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4 sm:p-5" aria-labelledby={id}>
      <h3 id={id} className="mb-3 text-base font-semibold">{title}</h3>
      {children}
    </section>
  )
}

function Rows({ children }: { children: ReactNode }) {
  return <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">{children}</dl>
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  const empty = value === null || value === undefined || value === ''
  return (
    <>
      <dt className="text-(--pickaroo-muted)">{label}</dt>
      <dd className="min-w-0 break-words">{empty ? '—' : value}</dd>
    </>
  )
}

/** Every section of the application, read-only. CLABE and ID number arrive already masked from the API. */
function ApplicationSections({ application }: { application: Review }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const field = (key: string) => t(`applicationReview.fields.${key}`)
  const { company, legalRepresentative: rep, bank } = application
  const branchName = (index: number) => application.branches[index]?.name || t('applicationReview.branchN', { number: index + 1 })
  const state = (code?: string | null) => (code ? t(`storeApplication.states.${code}`, { defaultValue: code }) : null)
  const address = (value: Address) => {
    if (!value) return null
    const street = [value.street, value.exteriorNumber && `#${value.exteriorNumber}`, value.interiorNumber && t('applicationReview.interior', { number: value.interiorNumber })].filter(Boolean).join(' ')
    const text = [street, value.neighborhood, value.postalCode, value.municipality, state(value.state)].filter(Boolean).join(', ')
    return text || null
  }
  const yesNo = (value?: boolean | null) => (value === null || value === undefined ? null : t(value ? 'applicationReview.yes' : 'applicationReview.no'))

  return (
    <div className="flex flex-col gap-4">
      <Section id="review-company" title={t('applicationReview.sections.COMPANY')}>
        <Rows>
          <Row label={field('personType')} value={company?.personType && t(`storeApplication.personTypes.${company.personType}`)} />
          <Row label={field('legalName')} value={company?.legalName} />
          <Row label={field('tradeName')} value={company?.tradeName} />
          <Row label={field('rfc')} value={company?.rfc} />
          <Row label={field('taxRegime')} value={company?.taxRegime && t(`storeApplication.taxRegimes.${company.taxRegime}`, { defaultValue: company.taxRegime })} />
          <Row label={field('fiscalAddress')} value={address(company?.fiscalAddress)} />
          <Row label={field('invoiceEmail')} value={company?.invoiceEmail} />
          <Row label={field('scianCode')} value={company?.scianCode} />
          <Row label={field('website')} value={company?.website} />
          <Row label={field('socialLinks')} value={company?.socialLinks?.length ? company.socialLinks.join(', ') : null} />
          {company?.incorporationDeed && <>
            <Row label={field('deedNumber')} value={company.incorporationDeed.deedNumber} />
            <Row label={field('notary')} value={[company.incorporationDeed.notaryName, company.incorporationDeed.notaryNumber && `#${company.incorporationDeed.notaryNumber}`].filter(Boolean).join(' ')} />
            <Row label={field('deedDate')} value={formatDay(company.incorporationDeed.date, lang)} />
            <Row label={field('mercantileFolio')} value={company.incorporationDeed.mercantileFolio} />
          </>}
        </Rows>
      </Section>

      <Section id="review-representative" title={t('applicationReview.sections.LEGAL_REPRESENTATIVE')}>
        <Rows>
          <Row label={field('name')} value={[rep?.firstName, rep?.lastName, rep?.secondLastName].filter(Boolean).join(' ')} />
          <Row label={field('curp')} value={rep?.curp} />
          <Row label={field('birthDate')} value={formatDay(rep?.birthDate, lang)} />
          <Row label={field('position')} value={rep?.position} />
          <Row label={field('email')} value={rep?.email} />
          <Row label={field('mobilePhone')} value={rep?.mobilePhone} />
          <Row label={field('idDocument')} value={rep?.idDocument && [rep.idDocument.type && t(`storeApplication.idTypes.${rep.idDocument.type}`), rep.idDocument.numberMasked].filter(Boolean).join(' · ')} />
          {rep?.powerOfAttorney && <>
            <Row label={field('powerDeed')} value={rep.powerOfAttorney.deedNumber} />
            <Row label={field('notary')} value={rep.powerOfAttorney.notaryName} />
            <Row label={field('powerDate')} value={formatDay(rep.powerOfAttorney.date, lang)} />
          </>}
        </Rows>
      </Section>

      <Section id="review-branches" title={t('applicationReview.sections.BRANCHES')}>
        {application.branches.length === 0 && <p className="text-sm text-(--pickaroo-muted)">{t('applicationReview.none')}</p>}
        <div className="flex flex-col gap-4">
          {application.branches.map((branch, index) => (
            <div key={index} className="rounded-xl border border-(--pickaroo-border) p-3">
              <h4 className="mb-2 font-semibold">{branchName(index)}</h4>
              <Rows>
                <Row label={field('address')} value={address(branch.address)} />
                <Row label={field('phone')} value={branch.phone} />
                <Row label={field('schedule')} value={branch.weeklySchedule?.length ? branch.weeklySchedule.map(entry => `${t(`storeApplication.days.${entry.dayOfWeek}`)} ${entry.open}–${entry.close}`).join('; ') : null} />
                <Row label={field('pickup')} value={yesNo(branch.pickupEnabled)} />
                <Row label={field('delivery')} value={yesNo(branch.deliveryEnabled)} />
                <Row label={field('deliveryFee')} value={branch.deliveryFee == null ? null : formatMoney(branch.deliveryFee, lang)} />
                <Row label={field('freeDeliveryThreshold')} value={branch.freeDeliveryThreshold == null ? null : formatMoney(branch.freeDeliveryThreshold, lang)} />
                <Row label={field('sanitaryPermit')} value={branch.sanitaryPermit && [branch.sanitaryPermit.type && t(`storeApplication.permitTypes.${branch.sanitaryPermit.type}`), branch.sanitaryPermit.number].filter(Boolean).join(' · ')} />
              </Rows>
            </div>
          ))}
        </div>
      </Section>

      <Section id="review-bank" title={t('applicationReview.sections.BANK')}>
        <Rows>
          <Row label={field('bankName')} value={bank?.bankName} />
          <Row label={field('clabe')} value={bank?.clabeMasked} />
          <Row label={field('resolvedBank')} value={bank?.resolvedBank?.name} />
          <Row label={field('accountHolder')} value={bank?.accountHolder} />
        </Rows>
      </Section>

      <Section id="review-employees" title={t('applicationReview.sections.EMPLOYEES')}>
        {application.employees.length === 0 && <p className="text-sm text-(--pickaroo-muted)">{t('applicationReview.none')}</p>}
        <div className="flex flex-col gap-4">
          {application.employees.map((employee, index) => (
            <div key={index} className="rounded-xl border border-(--pickaroo-border) p-3">
              <h4 className="mb-2 font-semibold">{employee.name || t('applicationReview.employeeN', { number: index + 1 })}</h4>
              <Rows>
                <Row label={field('email')} value={employee.email} />
                <Row label={field('phone')} value={employee.phone} />
                <Row label={field('role')} value={employee.role && t(`storeApplication.roles.${employee.role}`)} />
                <Row label={field('worksAt')} value={employee.branchIndexes?.length ? employee.branchIndexes.map(branchName).join(', ') : null} />
                <Row label={field('vehicle')} value={employee.vehicleType && t(`storeApplication.vehicles.${employee.vehicleType}`)} />
                <Row label={field('driverLicense')} value={employee.driverLicenseNumber} />
              </Rows>
            </div>
          ))}
        </div>
      </Section>

      <Section id="review-consents" title={t('applicationReview.sections.CONSENTS')}>
        <ul className="flex flex-col gap-1 text-sm">
          {application.consents.map(consent => (
            <li key={consent.kind}>
              <span className="font-medium">{t(`storeApplication.legal.${consentKey(consent.kind)}`)}</span>
              {': '}
              {consent.acceptedVersion
                ? t(consent.upToDate ? 'applicationReview.consentAccepted' : 'applicationReview.consentOutdated', { version: consent.acceptedVersion, date: formatDateTime(consent.acceptedAt, lang) })
                : t('applicationReview.consentMissing')}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  )
}

/** `PRIVACY_NOTICE` -> `privacyNotice`: the keys of the shared legal texts. */
function consentKey(kind: string): string {
  return kind.toLowerCase().replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase())
}

export default ApplicationSections
