// The only place that touches the auth token and its expiry. Login, restore and logout build on it,
// and PIC-79 (refresh token) will extend it here without touching any screen.
const TOKEN_KEY = 'pickaroo.token'
const EXPIRY_KEY = 'pickaroo.tokenExpiresAt'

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
export function saveSessionToken(token: string, expiresInSeconds: number, now: number = Date.now()): void {
  setToken(token)
  setTokenExpiry(now + expiresInSeconds * 1000)
}

export function clearToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY)
    window.localStorage.removeItem(EXPIRY_KEY)
  } catch {
    // Storage unavailable: nothing to clear.
  }
}
