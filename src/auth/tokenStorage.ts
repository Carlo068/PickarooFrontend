// The only place that touches auth credentials. Access tokens sync across tabs in localStorage;
// refresh credentials stay scoped to the current tab in sessionStorage (or memory if unavailable).
const TOKEN_KEY = 'pickaroo.token'
const EXPIRY_KEY = 'pickaroo.tokenExpiresAt'
const REFRESH_KEY = 'pickaroo.refreshToken'
let memoryRefreshToken: string | null = null

export function getToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token)
}

/** Stores the moment (epoch ms) the token stops being valid. */
export function setTokenExpiry(expiresAtMs: number): void {
  window.localStorage.setItem(EXPIRY_KEY, String(expiresAtMs))
}

export function getRefreshToken(): string | null {
  try { return window.sessionStorage.getItem(REFRESH_KEY) ?? memoryRefreshToken } catch { return memoryRefreshToken }
}

/** True only when an expiry is stored and already in the past. A token without expiry is left to the server. */
export function isTokenExpired(now: number = Date.now()): boolean {
  try {
    const raw = window.localStorage.getItem(EXPIRY_KEY)
    if (raw === null) return false
    const expiresAt = Number(raw)
    return Number.isFinite(expiresAt) && expiresAt <= now
  } catch {
    return false
  }
}

/** Saves a fresh session token with its lifetime in seconds (the API's `expiresIn`). */
export function saveSessionToken(token: string, expiresInSeconds: number, refreshToken: string, now: number = Date.now()): void {
  setToken(token)
  setTokenExpiry(now + expiresInSeconds * 1000)
  memoryRefreshToken = refreshToken
  try { window.sessionStorage.setItem(REFRESH_KEY, refreshToken) } catch { /* Keep the credential in memory for this tab. */ }
}

export function clearToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY)
    window.localStorage.removeItem(EXPIRY_KEY)
  } catch {
    // Storage unavailable: nothing to clear.
  }
  clearRefreshToken()
}

/** Clears only this tab's refresh credential, without changing the shared access token. */
export function clearRefreshToken(): void {
  try { window.sessionStorage.removeItem(REFRESH_KEY) } catch { /* Storage unavailable. */ }
  memoryRefreshToken = null
}

/** Clear an expired credential only if it is still the active token. */
export function clearTokenIfMatches(expectedToken: string): boolean {
  if (getToken() !== expectedToken) return false
  clearToken()
  return true
}
