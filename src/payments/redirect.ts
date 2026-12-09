/** An external payment URL (Stripe) only when it is `https:`; anything else the API might send is ignored. */
export function externalUrl(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    return new URL(url).protocol === 'https:' ? url : null
  } catch {
    return null
  }
}

/** Sends the whole browser to an external page (Stripe's payment page or dashboard). Kept apart so tests can replace it. */
export function redirectToExternal(url: string): void {
  window.location.assign(url)
}
