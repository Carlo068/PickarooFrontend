/** `stripe.com` and its subdomains (checkout.stripe.com, connect.stripe.com...), nothing that merely ends in the same letters. */
export function isStripeHost(hostname: string): boolean {
  return hostname === 'stripe.com' || hostname.endsWith('.stripe.com')
}

/**
 * An external payment URL only when it is a plain `https:` Stripe URL (no credentials, no custom port); anything else the
 * API might send is ignored, so a wrong value can never send the browser to another site.
 */
export function externalUrl(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url)
    const ok = parsed.protocol === 'https:' && isStripeHost(parsed.hostname) && !parsed.username && !parsed.password && !parsed.port
    return ok ? url : null
  } catch {
    return null
  }
}

/** Sends the whole browser to an external page (Stripe's payment page or dashboard). Kept apart so tests can replace it. */
export function redirectToExternal(url: string): void {
  window.location.assign(url)
}
