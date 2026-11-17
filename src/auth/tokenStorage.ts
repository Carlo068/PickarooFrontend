// The only place that touches the auth token. PIC-86 builds login/logout on top of it.
const TOKEN_KEY = 'pickaroo.token'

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

export function clearToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY)
  } catch {
    // Storage unavailable: nothing to clear.
  }
}
