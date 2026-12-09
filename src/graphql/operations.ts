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

export const StorefrontContentQuery = graphql(`
  query StorefrontContent($storeId: ID!) {
    storefrontContent(storeId: $storeId) {
      banners { id slot storeId imageUrl imageAlt actionLabel productId collectionId startsAt endsAt isActive }
      collections { id name slug description storeId rule categoryId productIds imageUrl imageAlt sortOrder startsAt endsAt isActive }
      portfolios { id name slug description storeId collectionId imageUrl imageAlt sortOrder startsAt endsAt isActive }
    }
  }
`)

export const CollectionProductsQuery = graphql(`
  query CollectionProducts($collectionId: ID!, $storeId: ID!, $offset: Int!, $limit: Int!) {
    collectionProducts(collectionId: $collectionId, storeId: $storeId, offset: $offset, limit: $limit) {
      id name price effectivePrice activeDiscountPercent stock imageUrl
      store { id name }
      category { id name }
    }
  }
`)

export const ProductByIdQuery = graphql(`
  query ProductById($id: ID!) {
    product(id: $id) {
      id name description price effectivePrice activeDiscountPercent stock imageUrl unit isActive
      store { id name }
      category { id name }
    }
  }
`)

export const AdminProductsQuery = graphql(`
  query AdminProducts($storeId: ID) {
    products(storeId: $storeId, activeOnly: false, limit: 100, offset: 0) {
      id name description price imageUrl unit stock isActive
      store { id name }
      category { id name }
    }
  }
`)

export const AdminCollectionsQuery = graphql(`
  query AdminCollections($storeId: ID, $activeOnly: Boolean!) {
    commercialCollections(storeId: $storeId, activeOnly: $activeOnly) { id name slug description storeId rule categoryId productIds imageUrl imageAlt sortOrder startsAt endsAt isActive }
  }
`)

export const AdminPortfoliosQuery = graphql(`
  query AdminPortfolios($storeId: ID, $activeOnly: Boolean!) {
    portfolios(storeId: $storeId, activeOnly: $activeOnly) { id name slug description storeId collectionId imageUrl imageAlt sortOrder startsAt endsAt isActive }
  }
`)

export const AdminBannersQuery = graphql(`
  query AdminBanners($storeId: ID) {
    homeBanners(storeId: $storeId) { id slot storeId imageUrl imageAlt actionLabel productId collectionId startsAt endsAt isActive }
  }
`)

export const AdminCatalogContentQuery = graphql(`
  query AdminCatalogContent($storeId: ID) {
    products(storeId: $storeId, activeOnly: false, limit: 100, offset: 0) {
      id name description price imageUrl unit stock isActive
      discounts { id percent label startsAt endsAt isCurrent }
      store { id name }
      category { id name }
    }
    packages(storeId: $storeId, activeOnly: false) {
      id name description price imageUrl isActive availableStock alaCarteTotal savings
      store { id name }
      items { productId quantity product { id name imageUrl isActive } }
    }
    categories { id name icon sortOrder }
    commercialCollections(storeId: $storeId, activeOnly: false) { id name slug description storeId rule categoryId productIds imageUrl imageAlt sortOrder startsAt endsAt isActive }
    portfolios(storeId: $storeId, activeOnly: false) { id name slug description storeId collectionId imageUrl imageAlt sortOrder startsAt endsAt isActive }
    homeBanners(storeId: $storeId) { id slot storeId imageUrl imageAlt actionLabel productId collectionId startsAt endsAt isActive }
  }
`)

export const AdminSalesReportQuery = graphql(`
  query AdminSalesReport($from: DateTime!, $to: DateTime!, $storeId: ID) {
    salesReport(from: $from, to: $to, storeId: $storeId) {
      storeId storeName type itemId name quantity revenue orderCount
    }
  }
`)

export const AdminPackageComponentDemandQuery = graphql(`
  query AdminPackageComponentDemand($from: DateTime!, $to: DateTime!, $storeId: ID) {
    packageComponentDemand(from: $from, to: $to, storeId: $storeId) {
      storeId storeName productId name quantityNeeded packagesSold inPackages
    }
  }
`)

export const CreatePackageMutation = graphql(`
  mutation CreatePackage($input: PackageInput!) {
    createPackage(input: $input) { id name description price imageUrl isActive availableStock store { id name } items { productId quantity product { id name } } }
  }
`)

export const UpdatePackageMutation = graphql(`
  mutation UpdatePackage($id: ID!, $input: PackageUpdateInput!) {
    updatePackage(id: $id, input: $input) { id name description price imageUrl isActive availableStock store { id name } items { productId quantity product { id name } } }
  }
`)

export const SetPackageActiveMutation = graphql(`
  mutation SetPackageActive($id: ID!, $active: Boolean!) {
    setPackageActive(id: $id, active: $active) { id isActive }
  }
`)

export const AddProductDiscountMutation = graphql(`
  mutation AddProductDiscount($productId: ID!, $input: DiscountInput!) {
    addProductDiscount(productId: $productId, input: $input) {
      id discounts { id percent label startsAt endsAt isCurrent }
    }
  }
`)

export const RemoveProductDiscountMutation = graphql(`
  mutation RemoveProductDiscount($productId: ID!, $discountId: ID!) {
    removeProductDiscount(productId: $productId, discountId: $discountId) {
      id discounts { id percent label startsAt endsAt isCurrent }
    }
  }
`)

export const UploadCatalogImageMutation = graphql(`
  mutation UploadCatalogImage($storeId: ID!, $dataUrl: String!) {
    uploadCatalogImage(storeId: $storeId, dataUrl: $dataUrl) { url publicId }
  }
`)

export const CreateProductMutation = graphql(`
  mutation CreateProduct($input: ProductInput!) {
    createProduct(input: $input) { id name description price imageUrl unit stock isActive store { id name } category { id name } }
  }
`)

export const UpdateProductMutation = graphql(`
  mutation UpdateProduct($id: ID!, $input: ProductUpdateInput!) {
    updateProduct(id: $id, input: $input) { id name description price imageUrl unit stock isActive store { id name } category { id name } }
  }
`)

export const SetProductActiveMutation = graphql(`
  mutation SetProductActive($id: ID!, $active: Boolean!) {
    setProductActive(id: $id, active: $active) { id isActive }
  }
`)

export const CreateCommercialCollectionMutation = graphql(`
  mutation CreateCommercialCollection($input: CommercialCollectionInput!) {
    createCommercialCollection(input: $input) { id }
  }
`)

export const UpdateCommercialCollectionMutation = graphql(`
  mutation UpdateCommercialCollection($id: ID!, $input: CommercialCollectionInput!) {
    updateCommercialCollection(id: $id, input: $input) { id }
  }
`)

export const SetCommercialCollectionActiveMutation = graphql(`
  mutation SetCommercialCollectionActive($id: ID!, $active: Boolean!) {
    setCommercialCollectionActive(id: $id, active: $active) { id isActive }
  }
`)

export const CreatePortfolioMutation = graphql(`
  mutation CreatePortfolio($input: PortfolioInput!) {
    createPortfolio(input: $input) { id }
  }
`)

export const UpdatePortfolioMutation = graphql(`
  mutation UpdatePortfolio($id: ID!, $input: PortfolioInput!) {
    updatePortfolio(id: $id, input: $input) { id }
  }
`)

export const SetPortfolioActiveMutation = graphql(`
  mutation SetPortfolioActive($id: ID!, $active: Boolean!) {
    setPortfolioActive(id: $id, active: $active) { id isActive }
  }
`)

export const SaveHomeBannerMutation = graphql(`
  mutation SaveHomeBanner($input: HomeBannerInput!) {
    saveHomeBanner(input: $input) { id slot isActive }
  }
`)

export const SetHomeBannerActiveMutation = graphql(`
  mutation SetHomeBannerActive($id: ID!, $active: Boolean!) {
    setHomeBannerActive(id: $id, active: $active) { id isActive }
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
  mutation UpdateCustomerProfile($name: String!) {
    updateCustomerProfile(name: $name) { id name email role }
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

export const RequestPasswordRecoveryMutation = graphql(`
  mutation RequestPasswordRecovery($email: String!) {
    requestPasswordRecovery(email: $email) { accepted }
  }
`)

export const ResetPasswordMutation = graphql(`
  mutation ResetPassword($token: String!, $newPassword: String!) {
    resetPassword(token: $token, newPassword: $newPassword)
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

/** Administrative branch management includes inactive stores; mutations still enforce stores:manage in the API. */
export const AdminStoresQuery = graphql(`
  query AdminStores($activeOnly: Boolean!) {
    stores(activeOnly: $activeOnly) {
      id name phone schedule isActive deliveryFee freeDeliveryThreshold
      address { street city state zipCode lat lng }
    }
  }
`)

export const AdminAssignableStoresQuery = graphql(`
  query AdminAssignableStores($activeOnly: Boolean!) {
    stores(activeOnly: $activeOnly) { id name isActive address { street city } }
  }
`)

export const PickupStoreQuery = graphql(`
  query PickupStore($id: ID!) {
    store(id: $id) {
      id name
      pickupConfig { enabled timeZone slotMinutes capacityPerSlot leadMinutes hours { dayOfWeek open close } }
    }
  }
`)

export const CreateStoreMutation = graphql(`
  mutation CreateStore($input: StoreInput!) {
    createStore(input: $input) {
      id name phone schedule isActive deliveryFee freeDeliveryThreshold
      address { street city state zipCode lat lng }
    }
  }
`)

export const UpdateStoreMutation = graphql(`
  mutation UpdateStore($id: ID!, $input: StoreUpdateInput!) {
    updateStore(id: $id, input: $input) {
      id name phone schedule isActive deliveryFee freeDeliveryThreshold
      pickupConfig { enabled timeZone slotMinutes capacityPerSlot leadMinutes hours { dayOfWeek open close } }
      address { street city state zipCode lat lng }
    }
  }
`)

/** Admin directory; access is loaded on demand for the selected account. */
export const AdminUsersQuery = graphql(`
  query AdminUsers($limit: Int!, $offset: Int!) {
    users(limit: $limit, offset: $offset) {
      id name email role isActive createdAt
    }
  }
`)

export const StoreStaffQuery = graphql(`
  query StoreStaff($storeId: ID!, $limit: Int!, $offset: Int!) {
    storeStaff(storeId: $storeId, limit: $limit, offset: $offset) {
      id name email role isActive
    }
  }
`)

export const AssignStoreStaffByEmailMutation = graphql(`
  mutation AssignStoreStaffByEmail($email: String!, $storeId: ID!, $role: UserRole!) {
    assignStoreStaffByEmail(email: $email, storeId: $storeId, role: $role) {
      userId role permissions degraded stores { id name }
    }
  }
`)

export const AssignStoreStaffRoleMutation = graphql(`
  mutation AssignStoreStaffRole($userId: ID!, $storeId: ID!, $role: UserRole!) {
    assignStoreStaffRole(userId: $userId, storeId: $storeId, role: $role) {
      userId role permissions degraded stores { id name }
    }
  }
`)

export const RemoveStoreStaffMutation = graphql(`
  mutation RemoveStoreStaff($userId: ID!, $storeId: ID!) {
    removeStoreStaff(userId: $userId, storeId: $storeId) {
      userId role permissions degraded stores { id name }
    }
  }
`)

export const AdminUserAccessQuery = graphql(`
  query AdminUserAccess($userId: ID!) {
    userAccess(userId: $userId) {
      userId role permissions degraded
      stores { id name isActive address { street city } }
    }
  }
`)

export const AdminRolesQuery = graphql(`
  query AdminRoles {
    roles { name description inherits permissions effectivePermissions userCount }
  }
`)

export const AssignUserRoleMutation = graphql(`
  mutation AssignUserRole($userId: ID!, $role: UserRole!) {
    assignRole(userId: $userId, role: $role) {
      userId role permissions degraded stores { id name isActive address { street city } }
    }
  }
`)

export const SetUserActiveMutation = graphql(`
  mutation SetUserActive($userId: ID!, $active: Boolean!) {
    setUserActive(userId: $userId, active: $active) {
      id name email role isActive createdAt
    }
  }
`)

export const AssignUserToStoreMutation = graphql(`
  mutation AssignUserToStore($userId: ID!, $storeId: ID!) {
    assignUserToStore(userId: $userId, storeId: $storeId) {
      userId role permissions degraded stores { id name isActive address { street city } }
    }
  }
`)

export const RemoveUserFromStoreMutation = graphql(`
  mutation RemoveUserFromStore($userId: ID!, $storeId: ID!) {
    removeUserFromStore(userId: $userId, storeId: $storeId) {
      userId role permissions degraded stores { id name isActive address { street city } }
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
      paymentMethod
      paymentStatus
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
      paymentMethod
      paymentStatus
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
      paymentMethod
      paymentStatus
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
      paymentMethod
      paymentStatus
      paymentExpiresAt
      checkoutUrl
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
      id name items {
        quantity
        product { id name store { id name isActive } }
        package { id name store { id name isActive } }
      }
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

export const AddSavedAddressMutation = graphql(`
  mutation AddSavedAddress($userId: ID!, $address: AddressInput!) {
    addUserAddress(userId: $userId, address: $address) {
      id addresses { id label street city state zipCode isDefault }
    }
  }
`)

export const UpdateSavedAddressMutation = graphql(`
  mutation UpdateSavedAddress($userId: ID!, $addressId: ID!, $address: AddressInput!) {
    updateUserAddress(userId: $userId, addressId: $addressId, address: $address) {
      id addresses { id label street city state zipCode isDefault }
    }
  }
`)

export const SetDefaultSavedAddressMutation = graphql(`
  mutation SetDefaultSavedAddress($userId: ID!, $addressId: ID!) {
    setDefaultAddress(userId: $userId, addressId: $addressId) {
      id addresses { id label street city state zipCode isDefault }
    }
  }
`)

export const RemoveSavedAddressMutation = graphql(`
  mutation RemoveSavedAddress($userId: ID!, $addressId: ID!) {
    removeUserAddress(userId: $userId, addressId: $addressId) {
      id addresses { id label street city state zipCode isDefault }
    }
  }
`)

export const AdminAuditSummaryQuery = graphql(`
  query AdminAuditSummary($day: String) {
    auditSummary(day: $day) { category type total failures }
  }
`)

export const AdminAuditEventsQuery = graphql(`
  query AdminAuditEvents($category: AuditCategory!, $day: String, $limit: Int) {
    auditEvents(category: $category, day: $day, limit: $limit) {
      id type category actorId actorRole targetType targetId success reason occurredAt
    }
  }
`)

export const AdminAuditByActorQuery = graphql(`
  query AdminAuditByActor($actorId: ID!, $limit: Int) {
    auditByActor(actorId: $actorId, limit: $limit) {
      id type category actorId actorRole targetType targetId success reason occurredAt
    }
  }
`)

export const AdminAuditByTargetQuery = graphql(`
  query AdminAuditByTarget($targetType: String!, $targetId: ID!, $limit: Int) {
    auditByTarget(targetType: $targetType, targetId: $targetId, limit: $limit) {
      id type category actorId actorRole targetType targetId success reason occurredAt
    }
  }
`)

export const DeliveryMapOrdersQuery = graphql(`
  query DeliveryMapOrders($storeId: ID) {
    orders(storeId: $storeId, status: IN_DELIVERY, limit: 100, offset: 0) {
      id number mode status
      store { id name }
      driver { id name }
      driverLocation { lat lng updatedAt ageSeconds }
    }
  }
`)
