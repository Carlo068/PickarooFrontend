import { describe, expect, it } from 'vitest'
import { LOW_STOCK_THRESHOLD, MAX_STOCK, isLowStock, isOutOfStock, limitingItem, parseStock } from './stock'
import type { StorePackage } from './stock'

describe('parseStock', () => {
  it.each([['0', 0], ['7', 7], [' 12 ', 12], ['007', 7], [String(MAX_STOCK), MAX_STOCK]])('accepts %j', (text, value) => {
    expect(parseStock(text)).toBe(value)
  })

  it.each([['\t7\n', 7], ['00', 0], ['0007', 7], ['  0  ', 0]])('trims whitespace and leading zeros in %j', (text, value) => {
    expect(parseStock(text)).toBe(value)
  })

  it.each([['1e3'], ['1E3'], ['0x10'], ['1 2'], ['1,000'], ['99999999999999999999'], [String(MAX_STOCK + 1)], [String(MAX_STOCK * 10)]])(
    'rejects %j (not a plain whole number inside the API range)',
    (text) => {
      expect(parseStock(text)).toBeNull()
    },
  )

  it('accepts MAX_STOCK exactly, with or without padding', () => {
    expect(parseStock(` ${MAX_STOCK} `)).toBe(MAX_STOCK)
    expect(parseStock(`000${MAX_STOCK}`)).toBe(MAX_STOCK)
  })

  it.each([[''], ['  '], ['-1'], ['1.5'], ['abc'], ['+3']])('rejects %j', (text) => {
    expect(parseStock(text)).toBeNull()
  })
})

describe('badges thresholds', () => {
  it('flags low stock up to the threshold and out of stock at zero', () => {
    expect(LOW_STOCK_THRESHOLD).toBe(5)
    expect([0, 5, 6].map(isLowStock)).toEqual([true, true, false])
    expect([0, 1].map(isOutOfStock)).toEqual([true, false])
  })
})

const item = (name: string, stock: number, quantity: number, isActive = true) => ({
  quantity,
  product: { id: name, name, stock, unit: 'KG', isActive },
}) as unknown as StorePackage['items'][number]
const pkg = (...items: StorePackage['items']) => ({ id: 'k', name: 'P', isActive: true, availableStock: 0, items }) as unknown as StorePackage

describe('limitingItem', () => {
  it('is the component that allows the fewest packages', () => {
    expect(limitingItem(pkg(item('A', 44, 2), item('B', 5, 1), item('C', 100, 1)))?.product.name).toBe('B')
    expect(limitingItem(pkg(item('A', 9, 3), item('B', 7, 1)))?.product.name).toBe('A')
  })

  it('treats an inactive product as allowing none', () => {
    expect(limitingItem(pkg(item('A', 1, 1), item('B', 999, 1, false)))?.product.name).toBe('B')
  })

  it('is null without items', () => {
    expect(limitingItem(pkg())).toBeNull()
  })
})
