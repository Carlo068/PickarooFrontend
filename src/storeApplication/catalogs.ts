// Catalogs of the store application, mirroring the API's `domain/mx-catalogs.js`,
// `store-application-config.js` and `legal-documents.js` (PickarooAPI). The API stays the authority:
// these lists only drive the selects and the client checks. Names are in the i18n files.

export type PersonType = 'FISICA' | 'MORAL'

/** SAT c_RegimenFiscal codes and the person types each one applies to (`storeApplication.taxRegimes.<code>`). */
export const TAX_REGIMES: ReadonlyArray<{ code: string; personTypes: readonly PersonType[] }> = [
  { code: '601', personTypes: ['MORAL'] },
  { code: '603', personTypes: ['MORAL'] },
  { code: '605', personTypes: ['FISICA'] },
  { code: '606', personTypes: ['FISICA'] },
  { code: '607', personTypes: ['FISICA'] },
  { code: '608', personTypes: ['FISICA'] },
  { code: '610', personTypes: ['FISICA', 'MORAL'] },
  { code: '611', personTypes: ['FISICA'] },
  { code: '612', personTypes: ['FISICA'] },
  { code: '614', personTypes: ['FISICA'] },
  { code: '615', personTypes: ['FISICA'] },
  { code: '616', personTypes: ['FISICA'] },
  { code: '620', personTypes: ['MORAL'] },
  { code: '621', personTypes: ['FISICA'] },
  { code: '622', personTypes: ['MORAL'] },
  { code: '623', personTypes: ['MORAL'] },
  { code: '624', personTypes: ['MORAL'] },
  { code: '625', personTypes: ['FISICA'] },
  { code: '626', personTypes: ['FISICA', 'MORAL'] },
  { code: '628', personTypes: ['MORAL'] },
  { code: '629', personTypes: ['FISICA'] },
  { code: '630', personTypes: ['FISICA'] },
]

export const taxRegimesFor = (personType: string) =>
  TAX_REGIMES.filter(regime => (regime.personTypes as readonly string[]).includes(personType))

/** The 32 states by ISO 3166-2:MX code (what the API takes), with the first two digits of their postal codes. */
export const MEXICAN_STATES: ReadonlyArray<{ code: string; postal: ReadonlyArray<readonly [number, number]> }> = [
  { code: 'AGU', postal: [[20, 20]] },
  { code: 'BCN', postal: [[21, 22]] },
  { code: 'BCS', postal: [[23, 23]] },
  { code: 'CAM', postal: [[24, 24]] },
  { code: 'COA', postal: [[25, 27]] },
  { code: 'COL', postal: [[28, 28]] },
  { code: 'CHP', postal: [[29, 30]] },
  { code: 'CHH', postal: [[31, 33]] },
  { code: 'CMX', postal: [[1, 16]] },
  { code: 'DUR', postal: [[34, 35]] },
  { code: 'GUA', postal: [[36, 38]] },
  { code: 'GRO', postal: [[39, 41]] },
  { code: 'HID', postal: [[42, 43]] },
  { code: 'JAL', postal: [[44, 49]] },
  { code: 'MEX', postal: [[50, 57]] },
  { code: 'MIC', postal: [[58, 61]] },
  { code: 'MOR', postal: [[62, 62]] },
  { code: 'NAY', postal: [[63, 63]] },
  { code: 'NLE', postal: [[64, 67]] },
  { code: 'OAX', postal: [[68, 71]] },
  { code: 'PUE', postal: [[72, 75]] },
  { code: 'QUE', postal: [[76, 76]] },
  { code: 'ROO', postal: [[77, 77]] },
  { code: 'SLP', postal: [[78, 79]] },
  { code: 'SIN', postal: [[80, 82]] },
  { code: 'SON', postal: [[83, 85]] },
  { code: 'TAB', postal: [[86, 86]] },
  { code: 'TAM', postal: [[87, 89]] },
  { code: 'TLA', postal: [[90, 90]] },
  { code: 'VER', postal: [[91, 96]] },
  { code: 'YUC', postal: [[97, 97]] },
  { code: 'ZAC', postal: [[98, 99]] },
]

/** RENAPO state codes valid in positions 12-13 of a CURP (NE: born abroad). */
export const CURP_STATE_CODES = new Set([
  'AS', 'BC', 'BS', 'CC', 'CL', 'CM', 'CS', 'CH', 'DF', 'DG', 'GT', 'GR', 'HG', 'JC', 'MC', 'MN',
  'MS', 'NT', 'NL', 'OC', 'PL', 'QT', 'QR', 'SP', 'SL', 'SR', 'TC', 'TS', 'TL', 'VZ', 'YN', 'ZS', 'NE',
])

export const LIMITS = { branchesMin: 1, branchesMax: 20, employeesMax: 50, minRepresentativeAge: 18, socialLinksMax: 10 } as const

export const EMPLOYEE_ROLES = ['MANAGER', 'STAFF', 'DELIVERY'] as const
export const VEHICLE_TYPES = ['BICYCLE', 'MOTORCYCLE', 'CAR', 'ON_FOOT'] as const
export const needsDriverLicense = (vehicleType: string) => vehicleType === 'MOTORCYCLE' || vehicleType === 'CAR'
export const ID_DOCUMENT_TYPES = ['INE', 'PASSPORT'] as const
export const SANITARY_PERMIT_TYPES = ['COFEPRIS_NOTICE', 'MUNICIPAL_LICENSE'] as const

/** The five consents: input field, API kind and the `/legal/<slug>` page of its text. */
export const CONSENTS = [
  { field: 'privacyNotice', kind: 'PRIVACY_NOTICE', slug: 'privacy-notice' },
  { field: 'merchantTerms', kind: 'MERCHANT_TERMS', slug: 'merchant-terms' },
  { field: 'truthfulnessDeclaration', kind: 'TRUTHFULNESS_DECLARATION', slug: 'truthfulness-declaration' },
  { field: 'documentVerification', kind: 'DOCUMENT_VERIFICATION', slug: 'document-verification' },
  { field: 'employeeDataAuthorization', kind: 'EMPLOYEE_DATA_AUTHORIZATION', slug: 'employee-data-authorization' },
] as const

export type ConsentField = (typeof CONSENTS)[number]['field']

/** Resend cooldown of the verification code (the API ignores a new request within 60 s). */
export const RESEND_COOLDOWN_SECONDS = 60
