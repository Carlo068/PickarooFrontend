/** `?store=…` of a storefront URL, the only part of its query that still means something in the cart (and back). */
export function storeSearch(search: string): string {
  const store = new URLSearchParams(search).get('store')
  return store ? '?' + new URLSearchParams({ store }).toString() : ''
}

/** Address of the cart page; it remembers the store chosen in the catalog, so "Browse products" goes back to it. */
export function cartPath(search: string): string {
  return '/carrito' + storeSearch(search)
}
