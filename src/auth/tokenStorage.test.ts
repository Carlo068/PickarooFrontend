import { describe, expect, it } from 'vitest'
import { clearToken, getRefreshToken, getToken, isTokenExpired, saveSessionToken, setToken } from './tokenStorage'

describe('tokenStorage', () => {
  it('returns null when empty, stores, and clears the token', () => {
    expect(getToken()).toBeNull()
    setToken('abc')
    expect(getToken()).toBe('abc')
    clearToken()
    expect(getToken()).toBeNull()
  })
})

describe('token expiry', () => {
  it('stores the expiry with the token, reports past expiry and clears both', () => {
    expect(isTokenExpired()).toBe(false)
    saveSessionToken('abc', 3600, 'refresh-secret', 1_000)
    expect(getToken()).toBe('abc')
    expect(getRefreshToken()).toBe('refresh-secret')
    expect(window.localStorage.getItem('pickaroo.refreshToken')).toBeNull()
    expect(isTokenExpired(1_000 + 3_599_000)).toBe(false)
    expect(isTokenExpired(1_000 + 3_600_000)).toBe(true)
    clearToken()
    expect(getToken()).toBeNull()
    expect(getRefreshToken()).toBeNull()
    expect(isTokenExpired(Number.MAX_SAFE_INTEGER)).toBe(false)
  })
})
