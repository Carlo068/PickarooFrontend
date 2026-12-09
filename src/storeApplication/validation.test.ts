import { describe, expect, it } from 'vitest'
import { filledForm, VALID } from '../test/storeApplication'
import { emptyEmployee, emptyForm } from './form'
import {
  ageOn, clabeViolation, comparableName, curpBirthDate, curpViolation, isMxPhone, postalCodeViolation, rfcViolation,
  stepOfPath, taxRegimeViolation, validateAll, validateStep,
} from './validation'

const NOW = new Date('2026-12-08T12:00:00Z')

describe('RFC', () => {
  it('accepts a valid moral (12) and física (13) RFC with their homoclave', () => {
    expect(rfcViolation(VALID.rfcMoral, 'MORAL')).toBeNull()
    expect(rfcViolation(VALID.rfcFisica, 'FISICA')).toBeNull()
  })
  it('rejects a wrong check digit, the generic RFCs, a bad format and the wrong person type', () => {
    expect(rfcViolation('ABC680524P74')).toBe('CHECK_DIGIT')
    expect(rfcViolation('XAXX010101000')).toBe('GENERIC')
    expect(rfcViolation('ABC681324P73')).toBe('FORMAT')
    expect(rfcViolation('AB1')).toBe('FORMAT')
    expect(rfcViolation(VALID.rfcMoral, 'FISICA')).toBe('PERSON_TYPE')
  })
})

describe('CURP', () => {
  it('accepts a valid CURP and reads its birth date', () => {
    expect(curpViolation(VALID.curp)).toBeNull()
    expect(curpBirthDate(VALID.curp)).toBe(VALID.curpBirthDate)
  })
  it('rejects a wrong check digit and an unknown state code', () => {
    expect(curpViolation('GODE561231HDFRRN01')).toBe('CHECK_DIGIT')
    expect(curpViolation('GODE561231HZZRRN00')).toBe('FORMAT')
  })
})

describe('CLABE', () => {
  it('checks the 3-7-1 control digit', () => {
    expect(clabeViolation(VALID.clabe)).toBeNull()
    expect(clabeViolation('012180001234567890')).toBe('CHECK_DIGIT')
    expect(clabeViolation('0121800012345678')).toBe('FORMAT')
  })
})

describe('other identifiers', () => {
  it('postal codes are 5 digits of the chosen state', () => {
    expect(postalCodeViolation('06600', 'CMX')).toBeNull()
    expect(postalCodeViolation('0660')).toBe('FORMAT')
    expect(postalCodeViolation('64000', 'CMX')).toBe('STATE_MISMATCH')
  })
  it('phones are 10 digits, accepting spaces and +52', () => {
    expect(isMxPhone('55 1234 5678')).toBe(true)
    expect(isMxPhone('+52 55 1234 5678')).toBe(true)
    expect(isMxPhone('551234567')).toBe(false)
  })
  it('tax regimes are filtered by person type', () => {
    expect(taxRegimeViolation('601', 'MORAL')).toBeNull()
    expect(taxRegimeViolation('601', 'FISICA')).toBe('PERSON_TYPE')
    expect(taxRegimeViolation('626', 'FISICA')).toBeNull()
    expect(taxRegimeViolation('999')).toBe('UNKNOWN')
  })
  it('computes the age on a date and compares names like the API', () => {
    expect(ageOn('2008-12-09', NOW)).toBe(17)
    expect(ageOn('2008-12-08', NOW)).toBe(18)
    expect(comparableName('  Comercializadora  Pérez ')).toBe('COMERCIALIZADORA PEREZ')
    expect(comparableName('Peña')).toBe('PEÑA')
  })
})

describe('validateStep', () => {
  it('passes a complete application', () => {
    expect(validateAll(filledForm(), { complete: true, now: NOW, applicantEmail: 'eduardo@abarrotes.test' })).toEqual({})
  })

  it('without `complete` only checks formats (a partial draft can be saved)', () => {
    expect(validateStep('company', emptyForm(), { now: NOW })).toEqual({})
    const form = emptyForm()
    form.company.rfc = 'ABC680524P74'
    expect(validateStep('company', form, { now: NOW })).toEqual({ 'company.rfc': { rule: 'INVALID_RFC', reason: 'CHECK_DIGIT' } })
  })

  it('company: required fields, moral-only deed, regime of the person type, postal code of the state', () => {
    const form = filledForm()
    form.company.taxRegime = '612'
    form.company.fiscalAddress.postalCode = '64000'
    form.company.incorporationDeed.deedNumber = ''
    form.company.website = 'no-es-url'
    const errors = validateStep('company', form, { complete: true, now: NOW })
    expect(errors).toEqual({
      'company.taxRegime': { rule: 'INVALID_TAX_REGIME', reason: 'PERSON_TYPE' },
      'company.fiscalAddress.postalCode': { rule: 'INVALID_POSTAL_CODE', reason: 'STATE_MISMATCH' },
      'company.incorporationDeed.deedNumber': { rule: 'REQUIRED' },
      'company.website': { rule: 'INVALID_URL' },
    })
    form.company.personType = 'FISICA'
    form.company.rfc = VALID.rfcFisica
    form.company.taxRegime = '612'
    form.company.fiscalAddress.postalCode = '06600'
    form.company.website = ''
    expect(validateStep('company', form, { complete: true, now: NOW })).toEqual({})
  })

  it('representative: CURP check digit, age of 18 and the CURP birth date', () => {
    const form = filledForm()
    form.legalRepresentative.curp = 'GODE561231HDFRRN01'
    expect(validateStep('representative', form, { now: NOW })['legalRepresentative.curp']).toEqual({ rule: 'INVALID_CURP', reason: 'CHECK_DIGIT' })
    form.legalRepresentative.curp = VALID.curp
    form.legalRepresentative.birthDate = '2010-01-01'
    expect(validateStep('representative', form, { now: NOW })['legalRepresentative.birthDate']).toEqual({ rule: 'UNDERAGE' })
    form.legalRepresentative.birthDate = '1960-01-01'
    expect(validateStep('representative', form, { now: NOW })['legalRepresentative.birthDate']).toEqual({ rule: 'BIRTH_DATE_MISMATCH' })
  })

  it('representative: the ID number is only required when none is stored', () => {
    const form = filledForm()
    form.legalRepresentative.idDocument.number = ''
    expect(validateStep('representative', form, { complete: true, now: NOW })['legalRepresentative.idDocument.number']).toEqual({ rule: 'REQUIRED' })
    expect(validateStep('representative', form, { complete: true, now: NOW, hasStoredIdNumber: true })).toEqual({})
  })

  it('branches: phone, schedule (closing after opening, at least one day), delivery fee, location', () => {
    const form = filledForm()
    form.branches[0].phone = '123'
    form.branches[0].schedule[0] = { day: 1, open: true, from: '18:00', to: '09:00' }
    form.branches[0].deliveryEnabled = true
    form.branches[0].address.lat = '200'
    expect(validateStep('branches', form, { complete: true, now: NOW })).toEqual({
      'branches[0].phone': { rule: 'INVALID_PHONE' },
      'branches[0].weeklySchedule[0]': { rule: 'INVALID_SCHEDULE' },
      'branches[0].deliveryFee': { rule: 'REQUIRED' },
      'branches[0].address.lat': { rule: 'INVALID_LOCATION' },
    })
    form.branches[0].schedule[0].open = false
    expect(validateStep('branches', form, { complete: true, now: NOW })['branches[0].weeklySchedule']).toEqual({ rule: 'REQUIRED' })
  })

  it('bank: CLABE check digit, stored CLABE, account holder equal to the legal name', () => {
    const form = filledForm()
    form.bank.clabe = '012180001234567890'
    expect(validateStep('bank', form, { now: NOW })).toEqual({ 'bank.clabe': { rule: 'INVALID_CLABE', reason: 'CHECK_DIGIT' } })
    form.bank.clabe = ''
    form.bank.accountHolder = 'Otra Empresa'
    expect(validateStep('bank', form, { complete: true, now: NOW, hasStoredClabe: true })).toEqual({ 'bank.accountHolder': { rule: 'ACCOUNT_HOLDER_MISMATCH' } })
  })

  it('employees: unique emails other than the applicant, branches, DELIVERY vehicle and licence', () => {
    const form = filledForm()
    form.employees = [
      { ...emptyEmployee(), name: 'Ana', email: 'eduardo@abarrotes.test', role: 'STAFF', branchIndexes: [0] },
      { ...emptyEmployee(), name: 'Luis', email: 'luis@abarrotes.test', role: 'DELIVERY', branchIndexes: [], vehicleType: 'MOTORCYCLE' },
      { ...emptyEmployee(), name: 'Eva', email: 'LUIS@abarrotes.test', role: 'MANAGER', branchIndexes: [3] },
    ]
    expect(validateStep('employees', form, { complete: true, now: NOW, applicantEmail: 'eduardo@abarrotes.test' })).toEqual({
      'employees[0].email': { rule: 'REPRESENTATIVE_EMAIL' },
      'employees[1].branchIndexes': { rule: 'REQUIRED' },
      'employees[1].driverLicenseNumber': { rule: 'REQUIRED' },
      'employees[2].email': { rule: 'DUPLICATE_EMAIL' },
      'employees[2].branchIndexes': { rule: 'UNKNOWN_BRANCH' },
    })
  })

  it('review: the five consents are required to submit', () => {
    const form = filledForm()
    form.consents.merchantTerms = false
    expect(validateStep('review', form, { complete: true })).toEqual({ 'consents.merchantTerms': { rule: 'REQUIRED' } })
    expect(validateStep('review', form, {})).toEqual({})
  })

  it('maps API paths to their step', () => {
    expect(stepOfPath('company.fiscalAddress.postalCode')).toBe('company')
    expect(stepOfPath('legalRepresentative.curp')).toBe('representative')
    expect(stepOfPath('branches[2].weeklySchedule[0]')).toBe('branches')
    expect(stepOfPath('bank.clabe')).toBe('bank')
    expect(stepOfPath('employees[0].email')).toBe('employees')
    expect(stepOfPath('consents.privacyNotice')).toBe('review')
  })
})
