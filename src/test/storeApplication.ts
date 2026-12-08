import { HttpResponse } from 'msw'
import { CONSENTS } from '../storeApplication/catalogs'
import { emptyForm, toInput } from '../storeApplication/form'
import type { ApplicationForm, ApplicationView } from '../storeApplication/form'

// Identifiers valid under the API's own algorithms (PickarooAPI domain/mx-identifiers.js).
export const VALID = {
  rfcMoral: 'ABC680524P73',
  rfcFisica: 'GODE561231GR8',
  curp: 'GODE561231HDFRRN00',
  curpBirthDate: '1956-12-31',
  clabe: '012180001234567899',
}

export const APPLICANT_EMAIL = 'eduardo@abarrotes.test'
export const DRAFT_TOKEN = 'a'.repeat(43)
export const LEGAL_VERSION = 'draft-2026-12'

/** A complete, valid application form (persona moral). */
export function filledForm(): ApplicationForm {
  const form = emptyForm()
  form.company = {
    ...form.company, personType: 'MORAL', legalName: 'Abarrotes del Centro', tradeName: 'Abarrotes Centro', rfc: VALID.rfcMoral, taxRegime: '601',
    fiscalAddress: { street: 'Av. Reforma', exteriorNumber: '10', interiorNumber: '', neighborhood: 'Juárez', municipality: 'Cuauhtémoc', state: 'CMX', postalCode: '06600' },
    invoiceEmail: 'facturas@abarrotes.test', scianCode: '461110',
    incorporationDeed: { deedNumber: '123', notaryName: 'Lic. Ruiz', notaryNumber: '45', date: '2010-05-01', mercantileFolio: 'F-1' },
  }
  form.legalRepresentative = {
    ...form.legalRepresentative, firstName: 'Eduardo', lastName: 'González', position: 'Director', curp: VALID.curp, birthDate: VALID.curpBirthDate,
    mobilePhone: '5512345678', idDocument: { type: 'INE', number: 'ABC123456' },
    powerOfAttorney: { deedNumber: '77', notaryName: 'Lic. Ruiz', date: '2011-01-01' },
  }
  form.branches[0] = {
    ...form.branches[0], name: 'Centro', phone: '5598765432',
    address: { street: 'Calle 1', exteriorNumber: '5', interiorNumber: '', neighborhood: 'Centro', municipality: 'Cuauhtémoc', state: 'CMX', postalCode: '06000', lat: '19.43', lng: '-99.13' },
    sanitaryPermit: { type: 'COFEPRIS_NOTICE', number: 'AV-1' },
  }
  form.branches[0].schedule[0] = { day: 1, open: true, from: '09:00', to: '18:00' }
  form.bank = { bankName: 'BBVA', clabe: VALID.clabe, accountHolder: 'ABARROTES DEL CENTRO' }
  for (const key of Object.keys(form.consents) as Array<keyof typeof form.consents>) form.consents[key] = true
  return form
}

/** A StoreApplication as the API returns it: an empty draft, with `overrides` on top. */
export function applicationView(overrides: Partial<ApplicationView> = {}): ApplicationView {
  return {
    __typename: 'StoreApplication',
    id: 'app-1',
    status: 'DRAFT',
    applicantEmail: APPLICANT_EMAIL,
    editable: true,
    statusHistory: [{ status: 'DRAFT', at: '2026-12-01T10:00:00.000Z', reason: null }],
    company: null,
    legalRepresentative: null,
    branches: [],
    bank: null,
    employees: [],
    consents: CONSENTS.map(c => ({ kind: c.kind, currentVersion: LEGAL_VERSION, acceptedVersion: null, upToDate: false })),
    documents: [],
    warnings: [],
    submittedAt: null,
    ...overrides,
  } as ApplicationView
}

/** The view the API would answer after storing `form` (write-only fields masked, like the API). */
export function storedView(form: ApplicationForm, overrides: Partial<ApplicationView> = {}): ApplicationView {
  const input = toInput(form)
  return applicationView({
    company: { ...input.company, incorporationDeed: input.company?.incorporationDeed ?? null } as never,
    legalRepresentative: {
      ...input.legalRepresentative, email: APPLICANT_EMAIL,
      idDocument: { type: 'INE', numberMasked: '*****3456' },
    } as never,
    branches: input.branches as never,
    bank: { bankName: 'BBVA', accountHolder: 'ABARROTES DEL CENTRO', clabeMasked: '**************7899', resolvedBank: { code: '012', name: 'BBVA MEXICO' } } as never,
    employees: input.employees as never,
    ...overrides,
  })
}

/** A GraphQL error response with `extensions`. */
type ErrorBody = { errors: Array<{ message: string; extensions: { code: string } }> }
export const apiError = (extensions: Record<string, unknown>): HttpResponse<ErrorBody> =>
  // The cast only narrows the body type for MSW's resolver; the extensions are sent as given.
  HttpResponse.json({ errors: [{ message: 'API message never shown', extensions: extensions as { code: string } }] })

type Slot = ApplicationView['documents'][number]

/** A document slot as the API returns it (missing and required unless overridden). */
export const documentSlot = (kind: string, overrides: Partial<Slot> = {}): Slot => ({
  __typename: 'StoreApplicationDocumentSlot', kind, branchIndex: null, status: 'MISSING', required: true,
  contentType: null, bytes: null, issuedOn: null, uploadedAt: null, ...overrides,
} as Slot)
