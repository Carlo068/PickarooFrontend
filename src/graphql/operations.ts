import { graphql } from '../gql'

export const CategoriesQuery = graphql(`
  query StorefrontCategories {
    categories {
      id
      name
      icon
      sortOrder
    }
  }
`)

export const ProductsQuery = graphql(`
  query StorefrontProducts {
    products(limit: 100) {
      id
      name
      price
      effectivePrice
      activeDiscountPercent
      stock
      imageUrl
      category {
        id
        name
      }
    }
  }
`)
