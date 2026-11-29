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
  query StorefrontProducts($storeId: ID, $categoryId: ID, $search: String, $offset: Int!, $limit: Int!) {
    products(storeId: $storeId, categoryId: $categoryId, search: $search, offset: $offset, limit: $limit) {
      store { id name }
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
      refreshToken
      user {
        id
        name
        username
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

export const RefreshSessionMutation = graphql(`
  mutation RefreshSession($token: String!) {
    refreshToken(token: $token) { token expiresIn refreshToken }
  }
`)

export const RegisterCustomerMutation = graphql(`
  mutation RegisterCustomer($input: CreateUserInput!) {
    registerCustomer(input: $input) { accepted }
  }
`)

export const VerifyCustomerEmailMutation = graphql(`
  mutation VerifyCustomerEmail($token: String!) {
    verifyCustomerEmail(token: $token)
  }
`)

export const ResendCustomerVerificationMutation = graphql(`
  mutation ResendCustomerVerification($email: String!) {
    resendCustomerVerification(email: $email)
  }
`)

export const UpdateCustomerProfileMutation = graphql(`
  mutation UpdateCustomerProfile($name: String!, $username: String!) {
    updateCustomerProfile(name: $name, username: $username) { id name username email role }
  }
`)

export const RequestCustomerEmailChangeMutation = graphql(`
  mutation RequestCustomerEmailChange($email: String!) {
    requestCustomerEmailChange(email: $email)
  }
`)

export const ChangeCustomerPasswordMutation = graphql(`
  mutation ChangeCustomerPassword($currentPassword: String!, $newPassword: String!) {
    changeCustomerPassword(currentPassword: $currentPassword, newPassword: $newPassword)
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
      username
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

/** One page of the branch orders list. `status` filters on the API; the mode filter has no argument and is applied by the screen. */
export const OrdersQuery = graphql(`
  query BranchOrders($storeId: ID, $status: OrderStatus, $limit: Int, $offset: Int) {
    orders(storeId: $storeId, status: $status, limit: $limit, offset: $offset) {
      id
      number
      status
      mode
      createdAt
      total
      user {
        id
        name
      }
      store {
        id
        name
      }
      items {
        quantity
      }
    }
  }
`)

/** Everything the order detail shows. */
export const OrderQuery = graphql(`
  query BranchOrder($id: ID!) {
    order(id: $id) {
      id
      number
      status
      mode
      createdAt
      updatedAt
      subtotal
      discountTotal
      deliveryFee
      total
      notes
      user {
        id
        name
      email
      }
      store {
        id
        name
      }
      deliveryAddress {
        street
        city
        state
        zipCode
      }
      items {
        type
        name
        unit
        quantity
        unitPrice
        discountPercent
        lineDiscount
        lineTotal
        contents {
          quantity
          product {
            id
            name
            unit
          }
        }
      }
    }
  }
`)

/** Customer scoped order history and detail; the API enforces ownership for both queries. */
export const ShopperOrdersQuery = graphql(`
  query ShopperOrders($userId: ID!, $limit: Int, $offset: Int) {
    orders(userId: $userId, limit: $limit, offset: $offset) {
      id
      number
      status
      mode
      createdAt
      total
      store { id name }
      items { quantity }
    }
  }
`)

export const ShopperOrderQuery = graphql(`
  query ShopperOrder($id: ID!) {
    order(id: $id) {
      id
      number
      status
      mode
      createdAt
      subtotal
      deliveryFee
      total
      store { id name }
      items { name quantity unit unitPrice lineTotal }
    }
  }
`)

// The mutations return just what changes; Apollo merges it into the cached order the detail shows.
export const UpdateOrderStatusMutation = graphql(`
  mutation UpdateOrderStatus($id: ID!, $status: OrderStatus!) {
    updateOrderStatus(id: $id, status: $status) {
      id
      status
      updatedAt
    }
  }
`)

export const CancelOrderMutation = graphql(`
  mutation CancelOrder($id: ID!) {
    cancelOrder(id: $id) {
      id
      status
      updatedAt
    }
  }
`)

/** The store's categories (for the filter) and packages with what limits them; one request, refreshed together. */
export const InventoryStoreQuery = graphql(`
  query InventoryStore($storeId: ID!) {
    store(id: $storeId) {
      id
      categories {
        id
        name
      }
      packages(activeOnly: false) {
        id
        name
        isActive
        availableStock
        items {
          quantity
          product {
            id
            name
            stock
            unit
            isActive
          }
        }
      }
    }
  }
`)

/** One page of the store's products, inactive ones included (the API honours `activeOnly: false` for staff of the store). */
export const InventoryProductsQuery = graphql(`
  query InventoryProducts($storeId: ID!, $categoryId: ID, $search: String, $limit: Int, $offset: Int) {
    store(id: $storeId) {
      id
      products(categoryId: $categoryId, search: $search, activeOnly: false, limit: $limit, offset: $offset) {
        id
        name
        price
        unit
        stock
        isActive
        category {
          id
          name
        }
      }
    }
  }
`)

export const SetProductStockMutation = graphql(`
  mutation SetProductStock($id: ID!, $stock: Int!) {
    setProductStock(id: $id, stock: $stock) {
      id
      stock
    }
  }
`)

export const ShopperListsQuery = graphql(`
  query ShopperLists($userId: ID!) {
    shoppingLists(userId: $userId) {
      id name items { quantity product { id name } package { id name } }
    }
  }
`)

export const CreateShopperList = graphql(`
  mutation CreateShopperList($input: ShoppingListInput!) {
    createShoppingList(input: $input) {
      id name items { quantity product { id name } package { id name } }
    }
  }
`)

export const AddListProduct = graphql(`
  mutation AddShopperListProduct($listId: ID!, $productId: ID!, $quantity: Int!) {
    addItemToShoppingList(listId: $listId, productId: $productId, quantity: $quantity) {
      id name items { quantity product { id name } package { id name } }
    }
  }
`)

export const RemoveListProduct = graphql(`
  mutation RemoveShopperListProduct($listId: ID!, $productId: ID!) {
    removeItemFromShoppingList(listId: $listId, productId: $productId) {
      id name items { quantity product { id name } package { id name } }
    }
  }
`)

export const DeleteShopperList = graphql(`
  mutation DeleteShopperList($id: ID!) {
    deleteShoppingList(id: $id)
  }
`)

export const ShopperAddressesQuery = graphql(`
  query ShopperAddresses {
    me {
      id
      addresses { id label street city state zipCode isDefault }
      defaultAddress { id label street city state zipCode isDefault }
    }
  }
`)
