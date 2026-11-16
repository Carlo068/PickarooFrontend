import { describe, expect, it } from 'vitest'
import en from './en.json'
import es from './es.json'
import i18n, { LANGUAGE_STORAGE_KEY, detectLanguage, setLanguage } from './index'

function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix]
  return Object.entries(value).flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key))
}

describe('translations', () => {
  it('es.json and en.json have exactly the same keys', () => {
    expect(keys(en).sort()).toEqual(keys(es).sort())
  })

  it('has no empty values', () => {
    const empty = (value: unknown): boolean =>
      typeof value === 'string' ? value.trim() === '' : Object.values(value as object).some(empty)
    expect(empty(es)).toBe(false)
    expect(empty(en)).toBe(false)
  })
})

describe('language detection', () => {
  it('prefers the stored choice over the browser language', () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'es')
    const original = Object.getOwnPropertyDescriptor(window.navigator, 'languages')
    Object.defineProperty(window.navigator, 'languages', { value: ['en-US'], configurable: true })
    try {
      expect(detectLanguage()).toBe('es')
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en')
      expect(detectLanguage()).toBe('en')
    } finally {
      if (original) Object.defineProperty(window.navigator, 'languages', original)
      else delete (window.navigator as unknown as Record<string, unknown>).languages
    }
  })

  it('uses the browser language when nothing is stored', () => {
    const original = Object.getOwnPropertyDescriptor(window.navigator, 'languages')
    Object.defineProperty(window.navigator, 'languages', { value: ['en-GB', 'es'], configurable: true })
    try {
      expect(detectLanguage()).toBe('en')
    } finally {
      if (original) Object.defineProperty(window.navigator, 'languages', original)
      else delete (window.navigator as unknown as Record<string, unknown>).languages
    }
  })

  it('falls back to Spanish for unsupported languages', () => {
    const original = Object.getOwnPropertyDescriptor(window.navigator, 'languages')
    Object.defineProperty(window.navigator, 'languages', { value: ['fr-FR'], configurable: true })
    try {
      expect(detectLanguage()).toBe('es')
    } finally {
      if (original) Object.defineProperty(window.navigator, 'languages', original)
      else delete (window.navigator as unknown as Record<string, unknown>).languages
    }
  })

  it('setLanguage persists the choice and updates <html lang>', async () => {
    await setLanguage('en')
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en')
    expect(document.documentElement.lang).toBe('en')
    expect(i18n.language).toBe('en')
  })
})
