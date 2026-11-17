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

// The menu is a tree of unknown depth; GraphQL needs a fixed one, so three levels are requested
// (today the API has two: container -> page).
export const LoginMutation = graphql(`
  mutation Login($input: LoginInput!) {
    login(input: $input) {
      token
      expiresIn
      user {
        id
        name
        email
        role
      }
      access {
        userId
        role
        permissions
        stores {
          id
          name
        }
        degraded
      }
      menu {
        id
        title
        order
        path
        children {
          id
          title
          order
          path
          children {
            id
            title
            order
            path
          }
        }
      }
    }
  }
`)

export const LogoutMutation = graphql(`
  mutation Logout {
    logout
  }
`)

/** Restores the session after a reload: who I am, what I can do and my menu, in one request. */
export const SessionQuery = graphql(`
  query Session {
    me {
      id
      name
      email
      role
    }
    myAccess {
      userId
      role
      permissions
      stores {
        id
        name
      }
      degraded
    }
    myMenu {
      id
      title
      order
      path
      children {
        id
        title
        order
        path
        children {
          id
          title
          order
          path
        }
      }
    }
  }
`)

/** Public list of active stores; the store selector offers it to users with the all-stores scope. */
export const StoresQuery = graphql(`
  query Stores {
    stores {
      id
      name
    }
  }
`)

/** Operations whose own UNAUTHENTICATED/credential errors are handled by their caller, not the global link. */
export const LOCALLY_HANDLED_OPERATIONS = ['Login', 'Logout', 'Session']
