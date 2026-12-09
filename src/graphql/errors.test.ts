import { CombinedGraphQLErrors } from '@apollo/client/errors'
import { describe, expect, it } from 'vitest'
import en from '../i18n/en.json'
import es from '../i18n/es.json'
import i18n from '../i18n'
import { ERROR_TEXT_FIELDS, errorKey, errorMessage } from './errors'

const failure = (code: string, extensions: Record<string, unknown> = {}) =>
  new CombinedGraphQLErrors({ data: null, errors: [{ message: 'Mensaje interno del API', extensions: { code, ...extensions } }] })

/** Codes of PickarooAPI's "Códigos de error" table the dashboard can hit (the storefront-only cart and quote ones are left out). */
const CODES = [
  'UNAUTHENTICATED', 'FORBIDDEN', 'INVALID_CREDENTIALS', 'SERVICE_UNAVAILABLE', 'VALIDATION_ERROR', 'NOT_FOUND', 'DUPLICATE_VALUE',
  'EMAIL_ALREADY_REGISTERED', 'PASSWORD_TOO_SHORT', 'PASSWORD_TOO_LONG', 'WEAK_PASSWORD', 'INVALID_EMAIL', 'EMAIL_NOT_VERIFIED', 'RATE_LIMITED', 'INVALID_NAME', 'INVALID_PRICE', 'INVALID_STOCK', 'INVALID_QUANTITY',
  'INVALID_DAY_FORMAT', 'PACKAGE_SIZE_OUT_OF_RANGE', 'INVALID_PACKAGE_ITEM', 'DUPLICATE_PACKAGE_PRODUCT', 'PACKAGE_PRODUCT_NOT_FOUND',
  'PACKAGE_STORE_MISMATCH', 'ITEM_UNAVAILABLE', 'INSUFFICIENT_STOCK', 'ITEM_WITHOUT_STORE', 'STORE_INACTIVE', 'INVALID_ORDER_STATUS',
  'ORDER_ALREADY_IN_STATUS', 'INVALID_STATUS_TRANSITION', 'PICKUP_CANNOT_BE_DELIVERED', 'UNKNOWN_ROLE', 'ROLE_GRAPH_NODE_NOT_FOUND',
  'USER_NOT_ASSIGNED_TO_STORE', 'INTERNAL_SERVER_ERROR', 'BAD_USER_INPUT',
  'INVITATION_NOT_FOUND', 'INVITATION_EXPIRED', 'INVITATION_USED', 'INVITATION_ACCOUNT_EXISTS', 'INVITATION_EMAIL_MISMATCH', 'INVITATION_ROLE_CONFLICT', 'INVITATION_STORE_OWNER_CHANGED',
]
const FORBIDDEN_REASONS = [
  'PERMISSION_REQUIRED', 'NOT_RESOURCE_OWNER', 'ORDER_VIEW_DENIED', 'ORDER_STATUS_CHANGE_DENIED', 'ORDER_CANCEL_DENIED',
  'STORE_NOT_ASSIGNED', 'OWN_ORDERS_ONLY', 'CANNOT_CHANGE_OWN_ROLE',
]

describe('API error messages', () => {
  it.each([['es', es], ['en', en]] as const)('%s has text for every dashboard-reachable code and FORBIDDEN reason', (_, texts) => {
    const errors = texts.errors as Record<string, string>
    for (const code of CODES) expect(errors[code], code).toBeTruthy()
    for (const reason of FORBIDDEN_REASONS) expect(errors[`FORBIDDEN_${reason}`], reason).toBeTruthy()
  })

  it('maps each code to its own key', () => {
    for (const code of CODES) expect(errorKey(failure(code))).toBe(`errors.${code}`)
  })

  it('refines FORBIDDEN by its reason and falls back to the plain text for an unknown reason', () => {
    expect(errorKey(failure('FORBIDDEN', { reason: 'STORE_NOT_ASSIGNED' }))).toBe('errors.FORBIDDEN_STORE_NOT_ASSIGNED')
    expect(errorKey(failure('FORBIDDEN', { reason: 'SOMETHING_NEW' }))).toBe('errors.FORBIDDEN')
    expect(errorKey(failure('FORBIDDEN'))).toBe('errors.FORBIDDEN')
  })

  it('fills the structured fields into the text, in both languages', async () => {
    const stock = failure('INSUFFICIENT_STOCK', { productId: 'p1', name: 'Arrachera', requested: 5, available: 2 })
    expect(errorMessage(stock)).toBe('No alcanza el stock de Arrachera: se piden 5 y hay 2.')
    await i18n.changeLanguage('en')
    expect(errorMessage(stock)).toBe('Not enough stock of Arrachera: 5 requested and 2 available.')
    expect(errorMessage(failure('INVALID_STATUS_TRANSITION', { from: 'READY', to: 'PENDING' }))).toBe(
      'The order status changed while you were viewing it. We refreshed it.',
    )
  })

  it('lets the texts use only the extensions fields it passes on', () => {
    for (const texts of [es, en]) {
      const used = Object.values(texts.errors as Record<string, string>).flatMap((text) => [...text.matchAll(/{{(w+)}}/g)].map((m) => m[1]))
      for (const field of used) expect(ERROR_TEXT_FIELDS as readonly string[], field).toContain(field)
    }
  })

  it('ignores extensions that are i18next options, and shows markup in a value as plain text', async () => {
    const hostile = failure('INSUFFICIENT_STOCK', {
      name: '<img src=x onerror=alert(1)>',
      requested: 5,
      available: 2,
      lng: 'en',
      count: 1,
      context: 'x',
      ns: 'other',
      defaultValue: 'Injected',
      keyPrefix: 'errors',
      interpolation: { prefix: '[[', suffix: ']]' },
      returnObjects: true,
    })
    expect(i18n.language).toBe('es')
    expect(errorMessage(hostile)).toBe('No alcanza el stock de <img src=x onerror=alert(1)>: se piden 5 y hay 2.')
    await i18n.changeLanguage('en')
    expect(errorMessage(hostile)).toBe('Not enough stock of <img src=x onerror=alert(1)>: 5 requested and 2 available.')

    const unknown = failure('NOT_IN_THE_TABLE', { lng: 'en', defaultValue: 'Injected' })
    await i18n.changeLanguage('es')
    expect(errorMessage(unknown)).toBe('Algo salió mal. Intenta de nuevo.')
    // Objects are not text either.
    expect(errorMessage(failure('STORE_INACTIVE', { name: { toString: 'x' } }))).toBe('La sucursal {{name}} está desactivada.')
  })

  it('never shows the API message', () => {
    for (const code of [...CODES, 'NOT_IN_THE_TABLE']) expect(errorMessage(failure(code))).not.toContain('Mensaje interno')
  })
})
