import { HttpResponse } from 'msw'
import { graphql } from 'msw/graphql'

export const gateway = graphql.link('http://localhost:4000/')

export const categories = [
  { __typename: 'Category', id: 'c1', name: 'Frutas', icon: 'apple', sortOrder: 1 },
  { __typename: 'Category', id: 'c2', name: 'Lácteos', icon: null, sortOrder: 2 },
]

export const stores = [{ __typename: 'Store', id: 's1', name: 'Centro' }, { __typename: 'Store', id: 's2', name: 'Norte' }]

export const products = [
  {
    __typename: 'Product', id: 'p1', name: 'Manzanas Rojas', price: 100, effectivePrice: 90, activeDiscountPercent: 10,
    store: stores[0], stock: 90, imageUrl: 'https://img.test/manzanas.jpg', category: { __typename: 'Category', id: 'c1', name: 'Frutas' },
  },
  {
    __typename: 'Product', id: 'p2', name: 'Leche Entera', price: 25.5, effectivePrice: 25.5, activeDiscountPercent: 0,
    store: stores[1], stock: 200, imageUrl: null, category: { __typename: 'Category', id: 'c2', name: 'Lácteos' },
  },
  {
    __typename: 'Product', id: 'p3', name: 'Yogurt Natural', price: 40, effectivePrice: 40, activeDiscountPercent: 0,
    store: stores[1], stock: 3, imageUrl: null, category: { __typename: 'Category', id: 'c2', name: 'Lácteos' },
  },
]

export const catalogHandlers = [
  gateway.query('StorefrontContent', () => HttpResponse.json({ data: { storefrontContent: { banners: [], collections: [], portfolios: [] } } })),
  gateway.query('StorefrontCategories', () => HttpResponse.json({ data: { categories } })),
  gateway.query('Stores', () => HttpResponse.json({ data: { stores } })),
  gateway.query('StorefrontProducts', ({ variables: v }) => HttpResponse.json({ data: { products: products.filter(p =>
    (!v.storeId || p.store.id === v.storeId) && (!v.categoryId || p.category.id === v.categoryId) &&
    (!v.search || p.name.toLowerCase().includes(v.search.toLowerCase())),
  ).slice(v.offset, v.offset + v.limit) } })),
]
