import { describe, expect, it } from 'vitest'
import { formatRelativeTime } from './format'

const NOW = Date.parse('2026-03-10T12:00:00.000Z')
const ago = (seconds: number) => new Date(NOW - seconds * 1000).toISOString()

describe('formatRelativeTime', () => {
  it.each([
    [10, 'hace 10 segundos', '10 seconds ago'],
    [12, 'hace 12 segundos', '12 seconds ago'],
    [60, 'hace 1 minuto', '1 minute ago'],
    [5 * 60, 'hace 5 minutos', '5 minutes ago'],
    [3 * 3600, 'hace 3 horas', '3 hours ago'],
    [3 * 86_400, 'hace 3 días', '3 days ago'],
  ])('reads a time %i seconds back as past in both languages', (seconds, es, en) => {
    expect(formatRelativeTime(ago(seconds), NOW, 'es')).toBe(es)
    expect(formatRelativeTime(ago(seconds), NOW, 'en')).toBe(en)
  })

  it('reads "now" at the boundary and just before it', () => {
    expect(formatRelativeTime(ago(0), NOW, 'es')).toBe('ahora')
    expect(formatRelativeTime(ago(0), NOW, 'en')).toBe('now')
    expect(formatRelativeTime(ago(0.4), NOW, 'en')).toBe('now')
    expect(formatRelativeTime(ago(1), NOW, 'en')).toBe('1 second ago')
    expect(formatRelativeTime(ago(1), NOW, 'es')).toBe('hace 1 segundo')
  })

  it('never reads the future: a time slightly ahead of `now` is "now"', () => {
    expect(formatRelativeTime(ago(-0.4), NOW, 'en')).toBe('now')
    expect(formatRelativeTime(ago(-10), NOW, 'es')).toBe('ahora')
    expect(formatRelativeTime(ago(-10), NOW, 'en')).toBe('now')
    expect(formatRelativeTime(ago(-3600), NOW, 'es')).toBe('ahora')
  })
})
