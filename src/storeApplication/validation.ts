// Client checks of the store application. They mirror the API (`domain/mx-identifiers.js` and the draft and
// submit rules of `domain/store-application.js` in PickarooAPI) so most mistakes show before a request; the API
// stays the authority and its violations use the same paths and rule names.
//
// Errors are keyed by the API path of the field (`company.rfc`, `branches[1].address.postalCode`).
// `complete` adds the "required" checks (moving forward, submitting); without it only formats are checked,
// which is what a partial draft save needs.
import { CONSENTS, CURP_STATE_CODES, LIMITS, MEXICAN_STATES, needsDriverLicense, TAX_REGIMES } from './catalogs'
import type { ApplicationForm, AddressForm } from './form'
import { normalizePhone, scheduleInput, socialLinksOf } from './form'
import { documentPath, TAX_CERTIFICATE_MAX_AGE_DAYS } from './uploads'
import type { DocumentSlot } from './uploads'

export interface FieldError { rule: string; reason?: string }
export type FieldErrors = Record<string, FieldError>

export type StepId = 'company' | 'representative' | 'branches' | 'bank' | 'employees' | 'documents' | 'review'
export const STEPS: StepId[] = ['company', 'representative', 'branches', 'bank', 'employees', 'documents', 'review']

/** The step that holds a field path. */
export function stepOfPath(path: string): StepId {
  if (path.startsWith('company')) return 'company'
  if (path.startsWith('legalRepresentative')) return 'representative'
  if (path.startsWith('branches')) return 'branches'
  if (path.startsWith('bank')) return 'bank'
  if (path.startsWith('employees')) return 'employees'
  if (path.startsWith('documents')) return 'documents'
  return 'review'
}

// ---------- Dates ----------
function isRealDate(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

export function isIsoDate(value: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return Boolean(m) && isRealDate(Number(m![1]), Number(m![2]), Number(m![3]))
}

export function ageOn(birthDate: string, now: Date) {
  const [year, month, day] = birthDate.split('-').map(Number)
  let age = now.getUTCFullYear() - year
  if (now.getUTCMonth() + 1 < month || (now.getUTCMonth() + 1 === month && now.getUTCDate() < day)) age -= 1
  return age
}

// ---------- RFC (SAT) ----------
const RFC_PATTERN = /^([A-ZÑ&]{3,4})(\d{2})(\d{2})(\d{2})([A-Z\d]{2})([A\d])$/
const RFC_DICTIONARY = '0123456789ABCDEFGHIJKLMN&OPQRSTUVWXYZ Ñ'
const GENERIC_RFCS = ['XAXX010101000', 'XEXX010101000']

export function rfcCheckDigit(rfc: string) {
  const body = (rfc.length === 12 ? ' ' : '') + rfc.slice(0, -1)
  let sum = 0
  for (let i = 0; i < 12; i += 1) sum += RFC_DICTIONARY.indexOf(body[i]) * (13 - i)
  const digit = 11 - (sum % 11)
  return digit === 11 ? '0' : digit === 10 ? 'A' : String(digit)
}

/** null when valid, otherwise FORMAT, GENERIC, CHECK_DIGIT or PERSON_TYPE (12 characters is moral, 13 física). */
export function rfcViolation(rfc: string, personType: string | null = null) {
  if (GENERIC_RFCS.includes(rfc)) return 'GENERIC'
  const m = RFC_PATTERN.exec(rfc)
  if (!m) return 'FORMAT'
  const [year, month, day] = [Number(m[2]), Number(m[3]), Number(m[4])]
  if (!isRealDate(1900 + year, month, day) && !isRealDate(2000 + year, month, day)) return 'FORMAT'
  if (rfcCheckDigit(rfc) !== rfc.at(-1)) return 'CHECK_DIGIT'
  if ((personType === 'MORAL' || personType === 'FISICA') && (rfc.length === 12 ? 'MORAL' : 'FISICA') !== personType) return 'PERSON_TYPE'
  return null
}

// ---------- CURP (RENAPO) ----------
const CURP_PATTERN = /^[A-Z][AEIOUX][A-Z]{2}(\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])[HMX]([A-Z]{2})[B-DF-HJ-NP-TV-Z]{3}([A-Z\d])(\d)$/
const CURP_DICTIONARY = '0123456789ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'

export function curpCheckDigit(curp: string) {
  let sum = 0
  for (let i = 0; i < 17; i += 1) sum += CURP_DICTIONARY.indexOf(curp[i]) * (18 - i)
  return String((10 - (sum % 10)) % 10)
}

/** Birth date in a CURP (YYYY-MM-DD): position 17 is a digit before 2000 and a letter from 2000 on. */
export function curpBirthDate(curp: string) {
  const m = CURP_PATTERN.exec(curp)
  if (!m) return null
  const century = /\d/.test(m[5]) ? 1900 : 2000
  return `${century + Number(m[1])}-${m[2]}-${m[3]}`
}

/** null when valid, otherwise FORMAT or CHECK_DIGIT. */
export function curpViolation(curp: string) {
  const m = CURP_PATTERN.exec(curp)
  const birthDate = curpBirthDate(curp)
  if (!m || !CURP_STATE_CODES.has(m[4]) || !birthDate || !isIsoDate(birthDate)) return 'FORMAT'
  if (curpCheckDigit(curp) !== curp.at(-1)) return 'CHECK_DIGIT'
  return null
}

// ---------- CLABE (Banxico, weights 3-7-1) ----------
const CLABE_WEIGHTS = [3, 7, 1]

export function clabeCheckDigit(clabe: string) {
  let sum = 0
  for (let i = 0; i < 17; i += 1) sum += (Number(clabe[i]) * CLABE_WEIGHTS[i % 3]) % 10
  return String((10 - (sum % 10)) % 10)
}

/** null when valid, otherwise FORMAT or CHECK_DIGIT. The bank code is checked by the API (UNKNOWN_BANK). */
export function clabeViolation(clabe: string) {
  if (!/^\d{18}$/.test(clabe)) return 'FORMAT'
  if (clabeCheckDigit(clabe) !== clabe[17]) return 'CHECK_DIGIT'
  return null
}

// ---------- Tax regime and postal code ----------
export function taxRegimeViolation(code: string, personType: string | null = null) {
  const regime = TAX_REGIMES.find(r => r.code === code)
  if (!regime) return 'UNKNOWN'
  if ((personType === 'MORAL' || personType === 'FISICA') && !regime.personTypes.includes(personType)) return 'PERSON_TYPE'
  return null
}

/** null when valid, otherwise FORMAT (not 5 digits, or no state uses that prefix) or STATE_MISMATCH. */
export function postalCodeViolation(postalCode: string, state: string | null = null) {
  if (!/^\d{5}$/.test(postalCode)) return 'FORMAT'
  const prefix = Number(postalCode.slice(0, 2))
  const inRanges = (entry: (typeof MEXICAN_STATES)[number]) => entry.postal.some(([from, to]) => prefix >= from && prefix <= to)
  if (!MEXICAN_STATES.some(inRanges)) return 'FORMAT'
  const selected = MEXICAN_STATES.find(entry => entry.code === state)
  if (selected && !inRanges(selected)) return 'STATE_MISMATCH'
  return null
}

export const isMxPhone = (value: string) => /^\d{10}$/.test(normalizePhone(value))
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const isEmail = (value: string) => EMAIL_PATTERN.test(value.trim())

export function isUrl(value: string) {
  if (value.length > 300) return false
  try { return ['http:', 'https:'].includes(new URL(value).protocol) } catch { return false }
}

/** Same comparison as the API for the account holder and the legal name: no accents, upper case, single spaces (Ñ kept). */
export function comparableName(value: string) {
  const keep = String.fromCharCode(0xe000) // stands in for Ñ while the accents are removed
  return value.toUpperCase().split('Ñ').join(keep).normalize('NFD').replace(/\p{M}/gu, '').split(keep).join('Ñ').replace(/\s+/g, ' ').trim()
}

// ---------- Step checks ----------
interface Context {
  applicantEmail?: string
  now?: Date
  /** Add the checks for missing required fields. */
  complete?: boolean
  /** The API already holds an ID number / CLABE (it only answers with the last 4). */
  hasStoredIdNumber?: boolean
  hasStoredClabe?: boolean
  /** The application's document slots (the API decides which exist and which are required). */
  documents?: readonly DocumentSlot[]
}

class Checker {
  errors: FieldErrors = {}
  readonly complete: boolean
  constructor(complete: boolean) { this.complete = complete }

  add(path: string, rule: string, reason?: string) {
    if (!this.errors[path]) this.errors[path] = reason ? { rule, reason } : { rule }
  }

  /** Returns the trimmed value, or null (after flagging it when required) when empty. */
  present(path: string, value: string, required = true) {
    const t = value.trim()
    if (t === '') { if (required && this.complete) this.add(path, 'REQUIRED'); return null }
    return t
  }

  text(path: string, value: string, { min = 1, max = 120, required = true } = {}) {
    const t = this.present(path, value, required)
    if (t === null) return
    if (t.length < min) this.add(path, 'TOO_SHORT')
    else if (t.length > max) this.add(path, 'TOO_LONG')
  }

  pastDate(path: string, value: string, now: Date, required = true) {
    const t = this.present(path, value, required)
    if (t !== null && (!isIsoDate(t) || t > now.toISOString().slice(0, 10))) this.add(path, 'INVALID_DATE')
  }

  address(prefix: string, address: AddressForm) {
    for (const key of ['street', 'neighborhood', 'municipality'] as const) this.text(`${prefix}.${key}`, address[key])
    this.text(`${prefix}.exteriorNumber`, address.exteriorNumber, { max: 20 })
    this.text(`${prefix}.interiorNumber`, address.interiorNumber, { max: 20, required: false })
    const state = this.present(`${prefix}.state`, address.state)
    const postalCode = this.present(`${prefix}.postalCode`, address.postalCode.replace(/\s+/g, ''))
    if (postalCode !== null) {
      const reason = postalCodeViolation(postalCode, state)
      if (reason) this.add(`${prefix}.postalCode`, 'INVALID_POSTAL_CODE', reason)
    }
  }
}

function checkCompany(c: Checker, form: ApplicationForm, now: Date) {
  const company = form.company
  const personType = c.present('company.personType', company.personType)
  c.text('company.legalName', company.legalName, { min: 2, max: 200 })
  c.text('company.tradeName', company.tradeName, { min: 2, max: 120 })
  const rfc = c.present('company.rfc', company.rfc.replace(/\s+/g, '').toUpperCase())
  if (rfc !== null) {
    const reason = rfcViolation(rfc, personType)
    if (reason) c.add('company.rfc', 'INVALID_RFC', reason)
  }
  const regime = c.present('company.taxRegime', company.taxRegime)
  if (regime !== null) {
    const reason = taxRegimeViolation(regime, personType)
    if (reason) c.add('company.taxRegime', 'INVALID_TAX_REGIME', reason)
  }
  c.address('company.fiscalAddress', company.fiscalAddress)
  const invoiceEmail = c.present('company.invoiceEmail', company.invoiceEmail)
  if (invoiceEmail !== null && !isEmail(invoiceEmail)) c.add('company.invoiceEmail', 'INVALID_EMAIL')
  const scian = c.present('company.scianCode', company.scianCode)
  if (scian !== null && !/^\d{6}$/.test(scian)) c.add('company.scianCode', 'INVALID_SCIAN')
  const website = c.present('company.website', company.website, false)
  if (website !== null && !isUrl(website)) c.add('company.website', 'INVALID_URL')
  const links = socialLinksOf(company.socialLinks)
  if (links.length > LIMITS.socialLinksMax) c.add('company.socialLinks', 'TOO_MANY')
  else if (links.some(link => !isUrl(link))) c.add('company.socialLinks', 'INVALID_URL')
  if (personType === 'MORAL') {
    const deed = company.incorporationDeed
    const p = 'company.incorporationDeed'
    c.text(`${p}.deedNumber`, deed.deedNumber, { max: 40 })
    c.text(`${p}.notaryName`, deed.notaryName, { min: 2, max: 120 })
    c.text(`${p}.notaryNumber`, deed.notaryNumber, { max: 10 })
    c.pastDate(`${p}.date`, deed.date, now)
    c.text(`${p}.mercantileFolio`, deed.mercantileFolio, { max: 40 })
  }
}

function checkRepresentative(c: Checker, form: ApplicationForm, now: Date, hasStoredIdNumber: boolean) {
  const rep = form.legalRepresentative
  const p = 'legalRepresentative'
  c.text(`${p}.firstName`, rep.firstName, { min: 2, max: 80 })
  c.text(`${p}.lastName`, rep.lastName, { min: 2, max: 80 })
  c.text(`${p}.secondLastName`, rep.secondLastName, { min: 2, max: 80, required: false })
  c.text(`${p}.position`, rep.position, { min: 2, max: 80 })
  const curp = c.present(`${p}.curp`, rep.curp.replace(/\s+/g, '').toUpperCase())
  const curpReason = curp === null ? null : curpViolation(curp)
  if (curpReason) c.add(`${p}.curp`, 'INVALID_CURP', curpReason)
  const birthDate = c.present(`${p}.birthDate`, rep.birthDate)
  if (birthDate !== null) {
    if (!isIsoDate(birthDate) || birthDate > now.toISOString().slice(0, 10)) c.add(`${p}.birthDate`, 'INVALID_DATE')
    else if (ageOn(birthDate, now) < LIMITS.minRepresentativeAge) c.add(`${p}.birthDate`, 'UNDERAGE')
    else if (curp !== null && !curpReason && curpBirthDate(curp) !== birthDate) c.add(`${p}.birthDate`, 'BIRTH_DATE_MISMATCH')
  }
  const mobile = c.present(`${p}.mobilePhone`, rep.mobilePhone)
  if (mobile !== null && !isMxPhone(mobile)) c.add(`${p}.mobilePhone`, 'INVALID_PHONE')
  c.present(`${p}.idDocument.type`, rep.idDocument.type)
  const idNumber = c.present(`${p}.idDocument.number`, rep.idDocument.number.replace(/\s+/g, '').toUpperCase(), !hasStoredIdNumber)
  if (idNumber !== null && !/^[A-Z0-9]{6,20}$/.test(idNumber)) c.add(`${p}.idDocument.number`, 'INVALID_ID_NUMBER')
  if (form.company.personType === 'MORAL') {
    const power = rep.powerOfAttorney
    c.text(`${p}.powerOfAttorney.deedNumber`, power.deedNumber, { max: 40 })
    c.text(`${p}.powerOfAttorney.notaryName`, power.notaryName, { min: 2, max: 120 })
    c.pastDate(`${p}.powerOfAttorney.date`, power.date, now)
  }
}

const isMoney = (value: string) => {
  const n = Number(value)
  return value.trim() !== '' && Number.isFinite(n) && n >= 0 && n <= 100_000
}

function checkCoordinate(c: Checker, path: string, value: string, limit: number) {
  const t = c.present(path, value)
  if (t === null) return
  const n = Number(t)
  if (!Number.isFinite(n) || n < -limit || n > limit) c.add(path, 'INVALID_LOCATION')
}

function checkBranches(c: Checker, form: ApplicationForm, complete: boolean) {
  if (form.branches.length > LIMITS.branchesMax) c.add('branches', 'TOO_MANY')
  if (complete && form.branches.length < LIMITS.branchesMin) c.add('branches', 'REQUIRED')
  form.branches.forEach((branch, i) => {
    const p = `branches[${i}]`
    c.text(`${p}.name`, branch.name, { min: 2, max: 120 })
    c.address(`${p}.address`, branch.address)
    checkCoordinate(c, `${p}.address.lat`, branch.address.lat, 90)
    checkCoordinate(c, `${p}.address.lng`, branch.address.lng, 180)
    const phone = c.present(`${p}.phone`, branch.phone)
    if (phone !== null && !isMxPhone(phone)) c.add(`${p}.phone`, 'INVALID_PHONE')
    const open = scheduleInput(branch.schedule)
    if (complete && !open.length) c.add(`${p}.weeklySchedule`, 'REQUIRED')
    open.forEach((entry, j) => {
      const valid = /^([01]\d|2[0-3]):[0-5]\d$/.test(entry.open) && /^([01]\d|2[0-3]):[0-5]\d$/.test(entry.close) && entry.open < entry.close
      if (!valid) c.add(`${p}.weeklySchedule[${j}]`, 'INVALID_SCHEDULE')
    })
    if (branch.deliveryEnabled) {
      if (c.present(`${p}.deliveryFee`, branch.deliveryFee) !== null && !isMoney(branch.deliveryFee)) c.add(`${p}.deliveryFee`, 'INVALID_AMOUNT')
      if (c.present(`${p}.freeDeliveryThreshold`, branch.freeDeliveryThreshold, false) !== null && !isMoney(branch.freeDeliveryThreshold)) {
        c.add(`${p}.freeDeliveryThreshold`, 'INVALID_AMOUNT')
      }
    }
    c.present(`${p}.sanitaryPermit.type`, branch.sanitaryPermit.type)
    c.text(`${p}.sanitaryPermit.number`, branch.sanitaryPermit.number, { max: 60 })
  })
}

function checkBank(c: Checker, form: ApplicationForm, complete: boolean, hasStoredClabe: boolean) {
  const bank = form.bank
  c.text('bank.bankName', bank.bankName, { min: 2, max: 80 })
  c.text('bank.accountHolder', bank.accountHolder, { min: 2, max: 200 })
  const clabe = c.present('bank.clabe', bank.clabe.replace(/\s+/g, ''), !hasStoredClabe)
  if (clabe !== null) {
    const reason = clabeViolation(clabe)
    if (reason) c.add('bank.clabe', 'INVALID_CLABE', reason)
  }
  if (complete && bank.accountHolder.trim() && form.company.legalName.trim()
    && comparableName(bank.accountHolder) !== comparableName(form.company.legalName)) {
    c.add('bank.accountHolder', 'ACCOUNT_HOLDER_MISMATCH')
  }
}

function checkEmployees(c: Checker, form: ApplicationForm, applicantEmail: string | undefined) {
  if (form.employees.length > LIMITS.employeesMax) c.add('employees', 'TOO_MANY')
  const seen = new Set<string>()
  form.employees.forEach((employee, i) => {
    const p = `employees[${i}]`
    c.text(`${p}.name`, employee.name, { min: 2, max: 120 })
    const email = c.present(`${p}.email`, employee.email)?.toLowerCase() ?? null
    if (email !== null) {
      if (!isEmail(email)) c.add(`${p}.email`, 'INVALID_EMAIL')
      else if (applicantEmail && email === applicantEmail.toLowerCase()) c.add(`${p}.email`, 'REPRESENTATIVE_EMAIL')
      else if (seen.has(email)) c.add(`${p}.email`, 'DUPLICATE_EMAIL')
      seen.add(email)
    }
    const phone = c.present(`${p}.phone`, employee.phone, false)
    if (phone !== null && !isMxPhone(phone)) c.add(`${p}.phone`, 'INVALID_PHONE')
    c.present(`${p}.role`, employee.role)
    if (c.complete && !employee.branchIndexes.length) c.add(`${p}.branchIndexes`, 'REQUIRED')
    if (employee.branchIndexes.some(n => n >= form.branches.length)) c.add(`${p}.branchIndexes`, 'UNKNOWN_BRANCH')
    if (employee.role === 'DELIVERY') {
      const vehicle = c.present(`${p}.vehicleType`, employee.vehicleType)
      if (vehicle !== null && needsDriverLicense(vehicle)) {
        const license = c.present(`${p}.driverLicenseNumber`, employee.driverLicenseNumber.replace(/\s+/g, '').toUpperCase())
        if (license !== null && !/^[A-Z0-9-]{4,30}$/.test(license)) c.add(`${p}.driverLicenseNumber`, 'INVALID_LICENSE')
      }
    }
  })
}

function checkDocuments(c: Checker, documents: readonly DocumentSlot[], now: Date) {
  for (const slot of documents) {
    const path = documentPath(slot)
    if (c.complete && slot.required && slot.status !== 'UPLOADED') c.add(path, 'REQUIRED')
    // An expired certificate only blocks submitting (moving between steps must stay possible).
    if (c.complete && slot.status === 'UPLOADED' && slot.issuedOn
      && Math.floor((now.getTime() - Date.parse(`${slot.issuedOn}T00:00:00Z`)) / 86_400_000) > TAX_CERTIFICATE_MAX_AGE_DAYS) {
      c.add(`${path}.issuedOn`, 'DOCUMENT_EXPIRED')
    }
  }
}

function checkConsents(c: Checker, form: ApplicationForm, complete: boolean) {
  if (!complete) return
  for (const consent of CONSENTS) if (!form.consents[consent.field]) c.add(`consents.${consent.field}`, 'REQUIRED')
}

/** Problems of one step's fields. */
export function validateStep(step: StepId, form: ApplicationForm, context: Context = {}): FieldErrors {
  const complete = context.complete ?? false
  const now = context.now ?? new Date()
  const c = new Checker(complete)
  switch (step) {
    case 'company': checkCompany(c, form, now); break
    case 'representative': checkRepresentative(c, form, now, context.hasStoredIdNumber ?? false); break
    case 'branches': checkBranches(c, form, complete); break
    case 'bank': checkBank(c, form, complete, context.hasStoredClabe ?? false); break
    case 'employees': checkEmployees(c, form, context.applicantEmail); break
    case 'review': checkConsents(c, form, complete); break
    case 'documents': checkDocuments(c, context.documents ?? [], now); break
  }
  return c.errors
}

/** Every step's problems (before submitting). */
export function validateAll(form: ApplicationForm, context: Context = {}): FieldErrors {
  return Object.assign({}, ...STEPS.map(step => validateStep(step, form, context))) as FieldErrors
}
