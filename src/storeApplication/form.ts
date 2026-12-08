// Form model of the store application: the editable state (all text as strings), how it is read from the
// API view and how it becomes a `StoreApplicationInput`. Saving sends only what changed since the last
// save (`diffInput`), relying on the API's merge rules (README "Alta de tiendas"):
//   · an absent section or field keeps what is stored, null deletes it;
//   · object sections (company, legalRepresentative, bank, consents) merge field by field, and their object
//     children (fiscalAddress, incorporationDeed, idDocument, powerOfAttorney) one more level;
//   · lists (branches, employees, socialLinks, weeklySchedule, branchIndexes) are replaced whole.
import type { DeliveryVehicleType, IdDocumentType, MexicanState, PersonType, SanitaryPermitType, StoreApplicationEmployeeRole, StoreApplicationInput, StoreApplicationViewFragment } from '../gql/graphql'
import { CONSENTS, needsDriverLicense } from './catalogs'
import type { ConsentField } from './catalogs'

export type ApplicationView = StoreApplicationViewFragment

export interface AddressForm {
  street: string
  exteriorNumber: string
  interiorNumber: string
  neighborhood: string
  municipality: string
  state: string
  postalCode: string
}

export interface CompanyForm {
  personType: string
  legalName: string
  tradeName: string
  rfc: string
  taxRegime: string
  fiscalAddress: AddressForm
  invoiceEmail: string
  scianCode: string
  website: string
  /** One link per line. */
  socialLinks: string
  incorporationDeed: { deedNumber: string; notaryName: string; notaryNumber: string; date: string; mercantileFolio: string }
}

export interface RepresentativeForm {
  firstName: string
  lastName: string
  secondLastName: string
  curp: string
  birthDate: string
  position: string
  mobilePhone: string
  /** `number` is write-only: the API answers with the last 4 only, so it starts empty and is sent only when typed. */
  idDocument: { type: string; number: string }
  powerOfAttorney: { deedNumber: string; notaryName: string; date: string }
}

/** One opening interval per day; `day` is ISO (Monday 1 … Sunday 7). */
export interface DaySchedule { day: number; open: boolean; from: string; to: string }

export interface BranchForm {
  name: string
  address: AddressForm & { lat: string; lng: string }
  phone: string
  schedule: DaySchedule[]
  pickupEnabled: boolean
  deliveryEnabled: boolean
  deliveryFee: string
  freeDeliveryThreshold: string
  sanitaryPermit: { type: string; number: string }
}

/** `clabe` is write-only, like the ID number. */
export interface BankForm { bankName: string; clabe: string; accountHolder: string }

export interface EmployeeForm {
  name: string
  email: string
  phone: string
  role: string
  branchIndexes: number[]
  vehicleType: string
  driverLicenseNumber: string
}

export interface ApplicationForm {
  company: CompanyForm
  legalRepresentative: RepresentativeForm
  branches: BranchForm[]
  bank: BankForm
  employees: EmployeeForm[]
  consents: Record<ConsentField, boolean>
}

const emptyAddress = (): AddressForm => ({ street: '', exteriorNumber: '', interiorNumber: '', neighborhood: '', municipality: '', state: '', postalCode: '' })

export const DAYS = [1, 2, 3, 4, 5, 6, 7] as const

export const emptySchedule = (): DaySchedule[] => DAYS.map(day => ({ day, open: false, from: '09:00', to: '18:00' }))

export const emptyBranch = (): BranchForm => ({
  name: '',
  address: { ...emptyAddress(), lat: '', lng: '' },
  phone: '',
  schedule: emptySchedule(),
  pickupEnabled: true,
  deliveryEnabled: false,
  deliveryFee: '',
  freeDeliveryThreshold: '',
  sanitaryPermit: { type: '', number: '' },
})

export const emptyEmployee = (): EmployeeForm => ({ name: '', email: '', phone: '', role: '', branchIndexes: [], vehicleType: '', driverLicenseNumber: '' })

export function emptyForm(): ApplicationForm {
  return {
    company: {
      personType: '', legalName: '', tradeName: '', rfc: '', taxRegime: '', fiscalAddress: emptyAddress(), invoiceEmail: '',
      scianCode: '', website: '', socialLinks: '',
      incorporationDeed: { deedNumber: '', notaryName: '', notaryNumber: '', date: '', mercantileFolio: '' },
    },
    legalRepresentative: {
      firstName: '', lastName: '', secondLastName: '', curp: '', birthDate: '', position: '', mobilePhone: '',
      idDocument: { type: '', number: '' }, powerOfAttorney: { deedNumber: '', notaryName: '', date: '' },
    },
    branches: [emptyBranch()],
    bank: { bankName: '', clabe: '', accountHolder: '' },
    employees: [],
    consents: Object.fromEntries(CONSENTS.map(c => [c.field, false])) as Record<ConsentField, boolean>,
  }
}

const s = (value: string | number | null | undefined) => (value === null || value === undefined ? '' : String(value))

function addressToForm(address: Partial<Record<keyof AddressForm, string | null>> | null | undefined): AddressForm {
  return {
    street: s(address?.street), exteriorNumber: s(address?.exteriorNumber), interiorNumber: s(address?.interiorNumber),
    neighborhood: s(address?.neighborhood), municipality: s(address?.municipality), state: s(address?.state), postalCode: s(address?.postalCode),
  }
}

/** The editable form for an application the API returned. Write-only fields (CLABE, ID number) start empty. */
export function viewToForm(view: ApplicationView): ApplicationForm {
  const company = view.company
  const rep = view.legalRepresentative
  const form = emptyForm()
  form.company = {
    personType: s(company?.personType), legalName: s(company?.legalName), tradeName: s(company?.tradeName), rfc: s(company?.rfc),
    taxRegime: s(company?.taxRegime), fiscalAddress: addressToForm(company?.fiscalAddress), invoiceEmail: s(company?.invoiceEmail),
    scianCode: s(company?.scianCode), website: s(company?.website), socialLinks: (company?.socialLinks ?? []).join('\n'),
    incorporationDeed: {
      deedNumber: s(company?.incorporationDeed?.deedNumber), notaryName: s(company?.incorporationDeed?.notaryName),
      notaryNumber: s(company?.incorporationDeed?.notaryNumber), date: s(company?.incorporationDeed?.date),
      mercantileFolio: s(company?.incorporationDeed?.mercantileFolio),
    },
  }
  form.legalRepresentative = {
    firstName: s(rep?.firstName), lastName: s(rep?.lastName), secondLastName: s(rep?.secondLastName), curp: s(rep?.curp),
    birthDate: s(rep?.birthDate), position: s(rep?.position), mobilePhone: s(rep?.mobilePhone),
    idDocument: { type: s(rep?.idDocument?.type), number: '' },
    powerOfAttorney: { deedNumber: s(rep?.powerOfAttorney?.deedNumber), notaryName: s(rep?.powerOfAttorney?.notaryName), date: s(rep?.powerOfAttorney?.date) },
  }
  form.branches = view.branches.length ? view.branches.map(branch => ({
    name: s(branch.name),
    address: { ...addressToForm(branch.address), lat: s(branch.address?.lat), lng: s(branch.address?.lng) },
    phone: s(branch.phone),
    schedule: DAYS.map(day => {
      const entry = branch.weeklySchedule?.find(e => e.dayOfWeek === day)
      return entry ? { day, open: true, from: entry.open, to: entry.close } : { day, open: false, from: '09:00', to: '18:00' }
    }),
    pickupEnabled: branch.pickupEnabled ?? false,
    deliveryEnabled: branch.deliveryEnabled ?? false,
    deliveryFee: s(branch.deliveryFee),
    freeDeliveryThreshold: s(branch.freeDeliveryThreshold),
    sanitaryPermit: { type: s(branch.sanitaryPermit?.type), number: s(branch.sanitaryPermit?.number) },
  })) : [emptyBranch()]
  form.bank = { bankName: s(view.bank?.bankName), clabe: '', accountHolder: s(view.bank?.accountHolder) }
  form.employees = view.employees.map(employee => ({
    name: s(employee.name), email: s(employee.email), phone: s(employee.phone), role: s(employee.role),
    branchIndexes: employee.branchIndexes ?? [], vehicleType: s(employee.vehicleType), driverLicenseNumber: s(employee.driverLicenseNumber),
  }))
  form.consents = Object.fromEntries(CONSENTS.map(c => [c.field, view.consents.some(entry => entry.kind === c.kind && entry.upToDate)])) as Record<ConsentField, boolean>
  return form
}

// ---------- Form → input ----------
/** Trimmed text, or null when empty (the API treats '' as null: delete). */
const text = (value: string) => (value.trim() === '' ? null : value.trim())
const upperText = (value: string) => text(value.replace(/\s+/g, ''))?.toUpperCase() ?? null
const number = (value: string) => {
  const t = value.trim()
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}
/** An object whose fields are all null is the object deleted. */
const objectOrNull = <T extends Record<string, unknown>>(value: T): T | null => (Object.values(value).every(v => v === null) ? null : value)

function addressInput(address: AddressForm) {
  return {
    street: text(address.street), exteriorNumber: text(address.exteriorNumber), interiorNumber: text(address.interiorNumber),
    neighborhood: text(address.neighborhood), municipality: text(address.municipality), state: text(address.state) as MexicanState | null,
    postalCode: text(address.postalCode.replace(/\s+/g, '')),
  }
}

/** Mexican phone as the API stores it: digits only, without +52. */
export function normalizePhone(value: string): string {
  const digits = value.replace(/[\s().-]/g, '')
  return digits.startsWith('+52') && digits.length === 13 ? digits.slice(3) : digits
}

const phone = (value: string) => text(normalizePhone(value))

export function socialLinksOf(value: string): string[] {
  return value.split('\n').map(line => line.trim()).filter(Boolean)
}

export const scheduleInput = (schedule: DaySchedule[]) =>
  schedule.filter(day => day.open).map(day => ({ dayOfWeek: day.day, open: day.from, close: day.to }))

/** The whole application as an input. Write-only fields are present only when typed. */
export function toInput(form: ApplicationForm, consentVersions: Partial<Record<ConsentField, string>> = {}): StoreApplicationInput {
  const { company, legalRepresentative: rep, bank } = form
  const isMoral = company.personType === 'MORAL'
  const links = socialLinksOf(company.socialLinks)
  const idNumber = upperText(rep.idDocument.number)
  const clabe = text(bank.clabe.replace(/\s+/g, ''))
  return {
    company: {
      personType: text(company.personType) as PersonType | null,
      legalName: text(company.legalName), tradeName: text(company.tradeName), rfc: upperText(company.rfc), taxRegime: text(company.taxRegime),
      fiscalAddress: objectOrNull(addressInput(company.fiscalAddress)), invoiceEmail: text(company.invoiceEmail)?.toLowerCase() ?? null,
      scianCode: text(company.scianCode), website: text(company.website), socialLinks: links.length ? links : null,
      incorporationDeed: isMoral ? objectOrNull({
        deedNumber: text(company.incorporationDeed.deedNumber), notaryName: text(company.incorporationDeed.notaryName),
        notaryNumber: text(company.incorporationDeed.notaryNumber), date: text(company.incorporationDeed.date),
        mercantileFolio: text(company.incorporationDeed.mercantileFolio),
      }) : null,
    },
    legalRepresentative: {
      firstName: text(rep.firstName), lastName: text(rep.lastName), secondLastName: text(rep.secondLastName), curp: upperText(rep.curp),
      birthDate: text(rep.birthDate), position: text(rep.position), mobilePhone: phone(rep.mobilePhone),
      idDocument: {
        type: text(rep.idDocument.type) as IdDocumentType | null,
        ...(idNumber ? { number: idNumber } : {}),
      },
      powerOfAttorney: isMoral ? objectOrNull({
        deedNumber: text(rep.powerOfAttorney.deedNumber), notaryName: text(rep.powerOfAttorney.notaryName), date: text(rep.powerOfAttorney.date),
      }) : null,
    },
    branches: form.branches.map(branch => ({
      name: text(branch.name),
      address: objectOrNull({ ...addressInput(branch.address), lat: number(branch.address.lat), lng: number(branch.address.lng) }),
      phone: phone(branch.phone),
      weeklySchedule: scheduleInput(branch.schedule),
      pickupEnabled: branch.pickupEnabled,
      deliveryEnabled: branch.deliveryEnabled,
      deliveryFee: branch.deliveryEnabled ? number(branch.deliveryFee) : null,
      freeDeliveryThreshold: branch.deliveryEnabled ? number(branch.freeDeliveryThreshold) : null,
      sanitaryPermit: objectOrNull({ type: text(branch.sanitaryPermit.type) as SanitaryPermitType | null, number: text(branch.sanitaryPermit.number) }),
    })),
    bank: {
      bankName: text(bank.bankName), accountHolder: text(bank.accountHolder),
      ...(clabe ? { clabe } : {}),
    },
    employees: form.employees.map(employee => {
      const delivery = employee.role === 'DELIVERY'
      return {
        name: text(employee.name), email: text(employee.email)?.toLowerCase() ?? null, phone: phone(employee.phone),
        role: text(employee.role) as StoreApplicationEmployeeRole | null,
        branchIndexes: [...employee.branchIndexes].sort((a, b) => a - b),
        vehicleType: delivery ? text(employee.vehicleType) as DeliveryVehicleType | null : null,
        driverLicenseNumber: delivery && needsDriverLicense(employee.vehicleType) ? upperText(employee.driverLicenseNumber) : null,
      }
    }),
    consents: Object.fromEntries(CONSENTS.map(c => [c.field, form.consents[c.field]
      ? { accepted: true, version: consentVersions[c.field] ?? null }
      : { accepted: false }])),
  }
}

// ---------- Changes since the last save ----------
const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
}

/** Field-by-field patch of an object section; `depth` 0 descends once more into object children (the API merges one level). */
function diffObject(previous: Record<string, unknown> | null | undefined, next: Record<string, unknown>, depth: number): Record<string, unknown> {
  const patch: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(next)) {
    if (value === undefined) continue
    const before = previous?.[key]
    if (depth === 0 && isPlainObject(value) && isPlainObject(before)) {
      const child = diffObject(before, value, depth + 1)
      if (Object.keys(child).length) patch[key] = child
    } else if (!sameValue(value, before)) {
      patch[key] = value
    }
  }
  return patch
}

const OBJECT_SECTIONS = ['company', 'legalRepresentative', 'bank', 'consents'] as const
const LIST_SECTIONS = ['branches', 'employees'] as const

/**
 * What to send so the stored application becomes `next`, given that `previous` is what the API holds: only the
 * sections that changed; in object sections only the changed fields (null deletes); lists whole. Empty when nothing changed.
 */
export function diffInput(previous: StoreApplicationInput, next: StoreApplicationInput): StoreApplicationInput {
  const patch: Record<string, unknown> = {}
  for (const section of OBJECT_SECTIONS) {
    const value = next[section]
    if (!isPlainObject(value)) continue
    const before = previous[section] as Record<string, unknown> | null | undefined
    const changes = diffObject(isPlainObject(before) ? before : null, value, 0)
    if (Object.keys(changes).length) patch[section] = changes
  }
  for (const section of LIST_SECTIONS) {
    if (next[section] && !sameValue(next[section], previous[section])) patch[section] = next[section]
  }
  return patch as StoreApplicationInput
}

export const isEmptyInput = (input: StoreApplicationInput) => Object.keys(input).length === 0

// ---------- Branch removal keeps employees pointing at the same branches ----------
/** Removes branch `index` and shifts the employees' branch indexes so each still points at the same branch. */
export function removeBranch(form: ApplicationForm, index: number): ApplicationForm {
  return {
    ...form,
    branches: form.branches.filter((_, i) => i !== index),
    employees: form.employees.map(employee => ({
      ...employee,
      branchIndexes: employee.branchIndexes.filter(n => n !== index).map(n => (n > index ? n - 1 : n)),
    })),
  }
}

/** The version of each consent that has to be accepted (`consents.currentVersion` from the API). */
export function consentVersions(view: ApplicationView | null): Partial<Record<ConsentField, string>> {
  const versions: Partial<Record<ConsentField, string>> = {}
  for (const c of CONSENTS) {
    const entry = view?.consents.find(e => e.kind === c.kind)
    if (entry) versions[c.field] = entry.currentVersion
  }
  return versions
}
