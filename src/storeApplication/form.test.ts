import { describe, expect, it } from 'vitest'
import { applicationView, documentSlot, filledForm, LEGAL_VERSION, storedView, VALID } from '../test/storeApplication'
import { clearDraftToken, readDraftToken, saveDraftToken } from './draftToken'
import { documentErrorMessage, fieldErrorsOf, fieldId, pathLabel } from './errors'
import { documentPath, localUploadProblem } from './uploads'
import { validateStep } from './validation'
import { CombinedGraphQLErrors } from '@apollo/client/errors'
import { consentVersions, diffInput, emptyEmployee, removeBranch, toInput, viewToForm } from './form'
import type { ApplicationForm } from './form'

const baselineOf = (form: ApplicationForm) => {
  const view = storedView(form)
  const loaded = viewToForm(view)
  return { view, loaded, baseline: toInput(loaded, consentVersions(view)) }
}

describe('form model and save payload', () => {
  it('reading the stored application back gives no changes to save', () => {
    const { view, loaded, baseline } = baselineOf(filledForm())
    expect(diffInput(baseline, toInput(loaded, consentVersions(view)))).toEqual({})
    // Write-only values are never read back.
    expect(loaded.bank.clabe).toBe('')
    expect(loaded.legalRepresentative.idDocument.number).toBe('')
  })

  it('sends only the changed field of an object section', () => {
    const { view, loaded, baseline } = baselineOf(filledForm())
    loaded.company.tradeName = 'Nuevo Nombre'
    expect(diffInput(baseline, toInput(loaded, consentVersions(view)))).toEqual({ company: { tradeName: 'Nuevo Nombre' } })
  })

  it('object children merge one level: only the changed address field is sent', () => {
    const { view, loaded, baseline } = baselineOf(filledForm())
    loaded.company.fiscalAddress.postalCode = '06700'
    expect(diffInput(baseline, toInput(loaded, consentVersions(view)))).toEqual({ company: { fiscalAddress: { postalCode: '06700' } } })
  })

  it('an emptied field is sent as null (the API deletes it)', () => {
    const { view, loaded, baseline } = baselineOf(filledForm())
    loaded.company.scianCode = '  '
    expect(diffInput(baseline, toInput(loaded, consentVersions(view)))).toEqual({ company: { scianCode: null } })
  })

  it('switching to persona física deletes the moral-only deed and power of attorney', () => {
    const { view, loaded, baseline } = baselineOf(filledForm())
    loaded.company.personType = 'FISICA'
    expect(diffInput(baseline, toInput(loaded, consentVersions(view)))).toEqual({
      company: { personType: 'FISICA', incorporationDeed: null },
      legalRepresentative: { powerOfAttorney: null },
    })
  })

  it('lists are sent whole when one item changes, and unchanged lists are not sent', () => {
    const form = filledForm()
    form.employees = [{ ...emptyEmployee(), name: 'Ana', email: 'ana@abarrotes.test', role: 'STAFF', branchIndexes: [0] }]
    const { view, loaded, baseline } = baselineOf(form)
    loaded.branches[0].phone = '5511112222'
    const patch = diffInput(baseline, toInput(loaded, consentVersions(view)))
    expect(Object.keys(patch)).toEqual(['branches'])
    expect(patch.branches).toHaveLength(1)
    expect(patch.branches?.[0]).toMatchObject({ name: 'Centro', phone: '5511112222', weeklySchedule: [{ dayOfWeek: 1, open: '09:00', close: '18:00' }] })
  })

  it('the CLABE and ID number are sent only when typed', () => {
    const { view, loaded, baseline } = baselineOf(filledForm())
    loaded.bank.clabe = VALID.clabe
    loaded.legalRepresentative.idDocument.number = 'xyz98765'
    expect(diffInput(baseline, toInput(loaded, consentVersions(view)))).toEqual({
      bank: { clabe: VALID.clabe },
      legalRepresentative: { idDocument: { number: 'XYZ98765' } },
    })
  })

  it('normalizes what it sends: phones without +52, upper-case RFC, lower-case emails', () => {
    const form = filledForm()
    form.legalRepresentative.mobilePhone = '+52 (55) 1234-5678'
    form.company.rfc = ' abc680524p73 '
    form.company.invoiceEmail = 'Facturas@Abarrotes.TEST'
    const input = toInput(form)
    expect(input.legalRepresentative?.mobilePhone).toBe('5512345678')
    expect(input.company?.rfc).toBe(VALID.rfcMoral)
    expect(input.company?.invoiceEmail).toBe('facturas@abarrotes.test')
  })

  it('only couriers carry a vehicle and a licence (only for motorcycle or car)', () => {
    const form = filledForm()
    form.employees = [
      { ...emptyEmployee(), name: 'Ana', role: 'STAFF', vehicleType: 'CAR', driverLicenseNumber: 'L-1' },
      { ...emptyEmployee(), name: 'Luis', role: 'DELIVERY', vehicleType: 'BICYCLE', driverLicenseNumber: 'L-2' },
      { ...emptyEmployee(), name: 'Eva', role: 'DELIVERY', vehicleType: 'CAR', driverLicenseNumber: 'l-3' },
    ]
    const employees = toInput(form).employees ?? []
    expect(employees.map(e => [e.vehicleType, e.driverLicenseNumber])).toEqual([[null, null], ['BICYCLE', null], ['CAR', 'L-3']])
  })

  it('accepted consents carry the version the API reports; unticking withdraws them', () => {
    const view = applicationView()
    const form = viewToForm(view)
    form.consents.privacyNotice = true
    const baseline = toInput(viewToForm(view), consentVersions(view))
    expect(diffInput(baseline, toInput(form, consentVersions(view)))).toEqual({ consents: { privacyNotice: { accepted: true, version: LEGAL_VERSION } } })
    const accepted = applicationView({ consents: view.consents.map(c => ({ ...c, acceptedVersion: LEGAL_VERSION, upToDate: true })) })
    const acceptedForm = viewToForm(accepted)
    expect(acceptedForm.consents.merchantTerms).toBe(true)
    acceptedForm.consents.merchantTerms = false
    expect(diffInput(toInput(viewToForm(accepted), consentVersions(accepted)), toInput(acceptedForm, consentVersions(accepted))))
      .toEqual({ consents: { merchantTerms: { accepted: false } } })
  })

  it('removing a branch shifts the employees\' branch indexes so they keep their branches', () => {
    const form = filledForm()
    form.branches = [form.branches[0], { ...form.branches[0], name: 'Norte' }, { ...form.branches[0], name: 'Sur' }]
    form.employees = [{ ...emptyEmployee(), name: 'Ana', branchIndexes: [0, 2] }, { ...emptyEmployee(), name: 'Luis', branchIndexes: [1] }]
    const next = removeBranch(form, 1)
    expect(next.branches.map(b => b.name)).toEqual(['Centro', 'Sur'])
    expect(next.employees.map(e => e.branchIndexes)).toEqual([[0, 1], []])
  })
})

describe('API errors', () => {
  const error = (extensions: Record<string, unknown>) => new CombinedGraphQLErrors({ errors: [{ message: 'x', extensions }] })

  it('maps every violation to its field path', () => {
    expect(fieldErrorsOf(error({
      code: 'INVALID_RFC', field: 'company.rfc', reason: 'CHECK_DIGIT',
      violations: [
        { field: 'company.rfc', rule: 'INVALID_RFC', reason: 'CHECK_DIGIT' },
        { field: 'branches[1].address.postalCode', rule: 'INVALID_POSTAL_CODE', reason: 'STATE_MISMATCH' },
        { field: 'employees[0].email', rule: 'DUPLICATE_EMAIL' },
      ],
    }))).toEqual({
      'company.rfc': { rule: 'INVALID_RFC', reason: 'CHECK_DIGIT' },
      'branches[1].address.postalCode': { rule: 'INVALID_POSTAL_CODE', reason: 'STATE_MISMATCH' },
      'employees[0].email': { rule: 'DUPLICATE_EMAIL' },
    })
  })

  it('maps APPLICATION_INCOMPLETE fields to required errors, and ignores errors without fields', () => {
    expect(fieldErrorsOf(error({ code: 'APPLICATION_INCOMPLETE', fields: ['bank.clabe', 'consents.privacyNotice'] }))).toEqual({
      'bank.clabe': { rule: 'REQUIRED' },
      'consents.privacyNotice': { rule: 'REQUIRED' },
    })
    expect(fieldErrorsOf(error({ code: 'RATE_LIMITED', retryAfterSeconds: 60 }))).toBeNull()
  })

  it('builds DOM ids and readable labels from paths', () => {
    expect(fieldId('branches[1].address.postalCode')).toBe('sa-branches-1-address-postalCode')
    expect(pathLabel('branches[1].address.postalCode')).toBe('Sucursal 2 · Código postal')
    expect(pathLabel('legalRepresentative.idDocument.number')).toBe('Número de identificación')
    expect(pathLabel('employees[0].name')).toBe('Empleado 1 · Nombre completo')
  })
})

describe('draft token storage', () => {
  it('keeps the token in sessionStorage only', () => {
    saveDraftToken('secret-token')
    expect(readDraftToken()).toBe('secret-token')
    expect(window.sessionStorage.getItem('pickaroo.storeApplication.token')).toBe('secret-token')
    expect(Object.values({ ...window.localStorage })).not.toContain('secret-token')
    clearDraftToken()
    expect(readDraftToken()).toBeNull()
  })
})

describe('documents', () => {
  const now = new Date('2026-12-08T12:00:00Z')
  const pdf = { type: 'application/pdf', size: 1000 }

  it('checks type, size and the tax certificate issue date before uploading', () => {
    expect(localUploadProblem({ kind: 'ID_FRONT' }, pdf, '', now)).toBeNull()
    expect(localUploadProblem({ kind: 'ID_FRONT' }, { type: 'image/gif', size: 10 }, '', now)).toBe('INVALID_DOCUMENT_TYPE')
    expect(localUploadProblem({ kind: 'ID_FRONT' }, { type: 'image/png', size: 10 * 1024 * 1024 + 1 }, '', now)).toBe('DOCUMENT_TOO_LARGE')
    expect(localUploadProblem({ kind: 'TAX_STATUS_CERTIFICATE' }, pdf, '', now)).toBe('ISSUED_ON_REQUIRED')
    expect(localUploadProblem({ kind: 'TAX_STATUS_CERTIFICATE' }, pdf, '2026-12-09', now)).toBe('ISSUED_ON_INVALID')
    expect(localUploadProblem({ kind: 'TAX_STATUS_CERTIFICATE' }, pdf, '2026-09-08', now)).toBe('DOCUMENT_EXPIRED')
    expect(localUploadProblem({ kind: 'TAX_STATUS_CERTIFICATE' }, pdf, '2026-09-09', now)).toBeNull()
  })

  it('required missing documents block submitting, with the API paths', () => {
    const documents = [
      documentSlot('ID_FRONT'), documentSlot('ID_BACK', { required: false }), documentSlot('SANITARY_PERMIT', { branchIndex: 0 }),
      documentSlot('TAX_STATUS_CERTIFICATE', { status: 'UPLOADED', issuedOn: '2026-08-01' }),
    ]
    expect(documentPath({ kind: 'SANITARY_PERMIT', branchIndex: 0 })).toBe('documents.SANITARY_PERMIT[0]')
    expect(validateStep('documents', filledForm(), { complete: true, now, documents })).toEqual({
      'documents.ID_FRONT': { rule: 'REQUIRED' },
      'documents.SANITARY_PERMIT[0]': { rule: 'REQUIRED' },
      'documents.TAX_STATUS_CERTIFICATE.issuedOn': { rule: 'DOCUMENT_EXPIRED' },
    })
    // Moving between steps (not complete) is never blocked by documents.
    expect(validateStep('documents', filledForm(), { now, documents })).toEqual({})
  })

  it('translates the upload errors', () => {
    const error = (extensions: Record<string, unknown>) => new CombinedGraphQLErrors({ errors: [{ message: 'x', extensions }] })
    expect(documentErrorMessage(error({ code: 'UPLOAD_VERIFICATION_FAILED', reason: 'SIZE_MISMATCH' }))).toBe('El tamaño del archivo no coincide. Elige el archivo de nuevo.')
    expect(documentErrorMessage(error({ code: 'DOCUMENT_TOO_LARGE', maxBytes: 5 * 1024 * 1024 }))).toBe('El archivo pesa más de 5 MB.')
    expect(documentErrorMessage(error({ code: 'SERVICE_UNAVAILABLE', service: 'STORE_APPLICATION_DOCUMENTS' }))).toMatch(/carga de documentos no está disponible/)
    expect(documentErrorMessage(error({ code: 'VALIDATION_ERROR', violations: [{ field: 'issuedOn', rule: 'DOCUMENT_EXPIRED' }] }))).toMatch(/más de 90 días/)
    expect(pathLabel('documents.SANITARY_PERMIT[1]')).toBe('Permiso sanitario · Sucursal 2')
  })
})
