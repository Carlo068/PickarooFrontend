import type { InventoryStoreQuery } from '../../gql/graphql'

/** A product with this much stock or less is flagged "low" (and "out of stock" at zero). A single constant for the whole screen. */
export const LOW_STOCK_THRESHOLD = 5

/** The API's `Int` is a signed 32-bit number. */
export const MAX_STOCK = 2_147_483_647

export const isOutOfStock = (stock: number) => stock === 0
export const isLowStock = (stock: number) => stock <= LOW_STOCK_THRESHOLD

/** The stock a draft text means: a whole number from 0 up, or null when it is anything else (empty, negative, decimal, text). */
export function parseStock(draft: string): number | null {
  const text = draft.trim()
  if (!/^\d+$/.test(text)) return null
  const value = Number(text)
  return value <= MAX_STOCK ? value : null
}

export type StorePackage = NonNullable<InventoryStoreQuery['store']>['packages'][number]

/**
 * The component that limits a package: the one that allows the fewest whole packages (an inactive product allows none,
 * as in the API's `availableStock`). Null when the package has no items.
 */
export function limitingItem(pkg: StorePackage): StorePackage['items'][number] | null {
  let limiting: StorePackage['items'][number] | null = null
  let fewest = Infinity
  for (const item of pkg.items) {
    const possible = item.product.isActive && item.quantity > 0 ? Math.floor(item.product.stock / item.quantity) : 0
    if (possible < fewest) {
      fewest = possible
      limiting = item
    }
  }
  return limiting
}
