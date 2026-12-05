import type { StorefrontProductsQuery } from '../gql/graphql'

export type Collection = string

export function readCollection(value: string | null): Collection | undefined {
  return value && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ? value : undefined
}

export function collectionUrl(search: string, collection: Collection): string {
  const params = new URLSearchParams(search)
  for (const filter of ['category', 'page', 'q']) params.delete(filter)
  params.set('collection', collection)
  return '/?' + params.toString() + '#catalogo'
}

const terms = {
  fresh: /\b(frutas?|verduras?|hortalizas?|lacteos?|milk|dairy|produce|fruit|vegetables?)\b/,
  pantry: /\b(despensa|abarrotes|pantry|granos|cereales|arroz|frijoles|harina|pastas?|tortillas?)\b/,
  coffee: /\b(cafe|cafes|coffee|espresso|cappuccino|capuchino|chocolates?|galletas?)\b/,
}

export function matchesCollection(product: StorefrontProductsQuery['products'][number], collection: Collection) {
  if (collection === 'offers') return product.activeDiscountPercent > 0
  const label = (product.category.name + ' ' + product.name).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  return terms[collection as keyof typeof terms]?.test(label) ?? false
}
