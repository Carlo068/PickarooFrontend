import { HttpResponse } from 'msw'
import { errorResponse } from './auth'
import { gateway } from './fixtures'

// msw types a response per operation; a JSON body of any shape is valid for all of them.
const reply = (body: unknown) => HttpResponse.json(body as Record<string, unknown>) as unknown as HttpResponse<undefined>

export const categories = {
  carnes: { __typename: 'Category', id: 'k1', name: 'Carnes' },
  frutas: { __typename: 'Category', id: 'k2', name: 'Frutas' },
}

export interface FakeProduct {
  __typename: 'Product'
  id: string
  storeId: string
  name: string
  price: number
  unit: string
  stock: number
  isActive: boolean
  category: { __typename: string; id: string; name: string }
}

export function makeProduct(id: string, overrides: Partial<FakeProduct> = {}): FakeProduct {
  return {
    __typename: 'Product', id, storeId: 's1', name: `Producto ${id}`, price: 100, unit: 'KG', stock: 50, isActive: true,
    category: categories.carnes, ...overrides,
  }
}

export interface FakePackage {
  id: string
  storeId: string
  name: string
  isActive: boolean
  availableStock: number
  items: { productId: string; quantity: number }[]
}

/** The product as the API sends it (without the fake's `storeId`). */
const wire = ({ storeId: _storeId, ...product }: FakeProduct) => {
  void _storeId
  return product
}

/**
 * An in-memory inventory behind the gateway: a store's products (filtered by category and search, paged by limit/offset,
 * inactive ones included), its categories and packages, and `setProductStock`. `calls` records what the client asked for.
 */
export function inventoryGateway(initial: FakeProduct[], packages: FakePackage[] = []) {
  const products = [...initial]
  const calls = {
    list: [] as Record<string, unknown>[],
    store: [] as string[],
    saves: [] as { id: string; stock: number }[],
  }
  /** Set to make the next save fail with this API code. */
  const fail: { next: { code: string; extensions?: Record<string, unknown> } | null } = { next: null }
  /** Set to a promise to hold every save until it resolves. */
  const hold: { until: Promise<void> | null } = { until: null }
  /**
   * Set to hold the product-list requests that `when` accepts until `until` resolves. The page is read when the request
   * arrives, so it is stale (as a slow response would be) by the time it is answered.
   */
  const holdList: { until: Promise<void> | null; when: (variables: Record<string, unknown>) => boolean } = {
    until: null,
    when: () => true,
  }

  const handlers = [
    gateway.query('InventoryProducts', async ({ variables }) => {
      calls.list.push(variables)
      const { storeId, categoryId, search, limit = 20, offset = 0 } = variables as {
        storeId: string; categoryId?: string; search?: string; limit?: number; offset?: number
      }
      const rows = products
        .filter((p) => p.storeId === storeId)
        .filter((p) => !categoryId || p.category.id === categoryId)
        .filter((p) => !search || p.name.toLowerCase().includes(search.toLowerCase()))
        .slice(offset, offset + limit)
        .map(wire)
      if (holdList.until && holdList.when(variables)) await holdList.until
      return reply({ data: { store: { __typename: 'Store', id: storeId, products: rows } } })
    }),
    gateway.query('InventoryStore', ({ variables }) => {
      const storeId = String(variables.storeId)
      calls.store.push(storeId)
      const own = products.filter((p) => p.storeId === storeId)
      const cats = [...new Map(own.filter((p) => p.isActive).map((p) => [p.category.id, p.category])).values()]
      const pkgs = packages
        .filter((pkg) => pkg.storeId === storeId)
        .map((pkg) => ({
          __typename: 'Package', id: pkg.id, name: pkg.name, isActive: pkg.isActive, availableStock: pkg.availableStock,
          items: pkg.items.map((item) => {
            const product = products.find((p) => p.id === item.productId) as FakeProduct
            return {
              __typename: 'PackageItem', quantity: item.quantity,
              product: { __typename: 'Product', id: product.id, name: product.name, stock: product.stock, unit: product.unit, isActive: product.isActive },
            }
          }),
        }))
      return reply({ data: { store: { __typename: 'Store', id: storeId, categories: cats, packages: pkgs } } })
    }),
    gateway.mutation('SetProductStock', async ({ variables }) => {
      const id = String(variables.id)
      const stock = Number(variables.stock)
      calls.saves.push({ id, stock })
      if (hold.until) await hold.until
      if (fail.next) {
        const { code, extensions } = fail.next
        fail.next = null
        return errorResponse(code, extensions)
      }
      const product = products.find((p) => p.id === id)
      if (!product) return errorResponse('NOT_FOUND', { entity: 'PRODUCT', id })
      product.stock = stock
      return reply({ data: { setProductStock: { __typename: 'Product', id, stock } } })
    }),
  ]
  return { products, calls, fail, hold, holdList, handlers }
}
