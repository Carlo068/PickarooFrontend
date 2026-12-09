import { describe, expect, it } from 'vitest'
import { externalUrl, isStripeHost } from './redirect'

describe('externalUrl', () => {
  it.each([
    'https://checkout.stripe.com/c/pay/cs_test_1#fid=abc',
    'https://connect.stripe.com/express/abc',
    'https://dashboard.stripe.com/x',
    'https://stripe.com/',
  ])('accepts %s', (url) => expect(externalUrl(url)).toBe(url))

  it.each([
    'http://checkout.stripe.com/c/pay/cs_test_1',
    'https://evilstripe.com/x',
    'https://stripe.com.evil.test/x',
    'https://checkout.stripe.com.evil.test/x',
    'https://evil.test/?u=https://checkout.stripe.com',
    'https://user:pass@checkout.stripe.com/x',
    'https://user@checkout.stripe.com/x',
    'https://checkout.stripe.com:8443/x',
    'https://checkout.stripe.com@evil.test/x',
    'javascript:alert(1)',
    'not a url',
    '',
  ])('rejects %s', (url) => expect(externalUrl(url)).toBeNull())

  it('ignores null and undefined', () => {
    expect(externalUrl(null)).toBeNull()
    expect(externalUrl(undefined)).toBeNull()
  })

  it('matches only stripe.com and its subdomains', () => {
    expect(isStripeHost('stripe.com')).toBe(true)
    expect(isStripeHost('a.b.stripe.com')).toBe(true)
    expect(isStripeHost('notstripe.com')).toBe(false)
  })
})
