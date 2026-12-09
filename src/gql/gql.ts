/* eslint-disable */
import * as types from './graphql';
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
    "\n  fragment ApplicationReviewDetail on StoreApplicationReview {\n    id\n    status\n    applicantEmail\n    submittedAt\n    createdAt\n    updatedAt\n    reviewer { id name }\n    statusHistory {\n      status at reason actorId actorName\n      reasons { section field message }\n    }\n    company {\n      personType legalName tradeName rfc taxRegime invoiceEmail scianCode website socialLinks\n      fiscalAddress { street exteriorNumber interiorNumber neighborhood municipality state postalCode }\n      incorporationDeed { deedNumber notaryName notaryNumber date mercantileFolio }\n    }\n    legalRepresentative {\n      firstName lastName secondLastName curp birthDate position email mobilePhone\n      idDocument { type numberMasked }\n      powerOfAttorney { deedNumber notaryName date }\n    }\n    branches {\n      name phone pickupEnabled deliveryEnabled deliveryFee freeDeliveryThreshold\n      address { street exteriorNumber interiorNumber neighborhood municipality state postalCode }\n      weeklySchedule { dayOfWeek open close }\n      sanitaryPermit { type number }\n    }\n    bank { bankName clabeMasked accountHolder resolvedBank { code name } }\n    employees { name email phone role branchIndexes vehicleType driverLicenseNumber }\n    consents { kind currentVersion acceptedVersion acceptedAt upToDate }\n    documents { kind branchIndex status required contentType bytes issuedOn uploadedAt }\n    warnings { code field }\n    approval { startedAt completedAt complete storeIds ownerUserId ownerExistingAccount }\n  }\n": typeof types.ApplicationReviewDetailFragmentDoc,
    "\n  query StoreApplications($status: StoreApplicationStatus, $search: String, $limit: Int!, $offset: Int!) {\n    storeApplications(status: $status, search: $search, limit: $limit, offset: $offset) {\n      total\n      items {\n        id status applicantEmail tradeName legalName rfc personType branchCount employeeCount submittedAt createdAt updatedAt\n        reviewer { id name }\n      }\n    }\n  }\n": typeof types.StoreApplicationsDocument,
    "\n  query StoreApplicationReview($id: ID!) {\n    storeApplication(id: $id) { ...ApplicationReviewDetail }\n  }\n": typeof types.StoreApplicationReviewDocument,
    "\n  query PendingStoreApplicationsCount {\n    pendingStoreApplicationsCount\n  }\n": typeof types.PendingStoreApplicationsCountDocument,
    "\n  query StoreApplicationDocumentUrl($id: ID!, $kind: StoreApplicationDocumentKind!, $branchIndex: Int) {\n    storeApplicationDocumentUrl(id: $id, kind: $kind, branchIndex: $branchIndex) { url expiresAt }\n  }\n": typeof types.StoreApplicationDocumentUrlDocument,
    "\n  mutation StartStoreApplicationReview($id: ID!) {\n    startStoreApplicationReview(id: $id) { ...ApplicationReviewDetail }\n  }\n": typeof types.StartStoreApplicationReviewDocument,
    "\n  mutation RequestStoreApplicationChanges($id: ID!, $reasons: [StoreApplicationChangeReasonInput!]!) {\n    requestStoreApplicationChanges(id: $id, reasons: $reasons) { ...ApplicationReviewDetail }\n  }\n": typeof types.RequestStoreApplicationChangesDocument,
    "\n  mutation RejectStoreApplication($id: ID!, $reason: String!) {\n    rejectStoreApplication(id: $id, reason: $reason) { ...ApplicationReviewDetail }\n  }\n": typeof types.RejectStoreApplicationDocument,
    "\n  mutation ApproveStoreApplication($id: ID!) {\n    approveStoreApplication(id: $id) {\n      storeIds ownerUserId provisioningComplete\n      notices { code email role }\n      application { ...ApplicationReviewDetail }\n    }\n  }\n": typeof types.ApproveStoreApplicationDocument,
    "\n  fragment ShopperCartDetails on Cart {\n    store { id name deliveryFee freeDeliveryThreshold acceptsCardPayments }\n    itemCount\n    items { available quantity product { id name imageUrl } package { id name imageUrl } }\n    unavailable { productId packageId name quantity reason availableQuantity }\n    quoteError\n    quote { total subtotal deliveryFee mode quoteId }\n  }\n": typeof types.ShopperCartDetailsFragmentDoc,
    "\n  query ShopperCart($mode: OrderMode) {\n    cart(mode: $mode) { ...ShopperCartDetails }\n  }\n": typeof types.ShopperCartDocument,
    "\n  query ReviewShopperCart($mode: OrderMode) {\n    cart(mode: $mode) {\n      quoteError\n      unavailable { productId packageId name quantity reason availableQuantity }\n      quote { quoteId }\n    }\n  }\n": typeof types.ReviewShopperCartDocument,
    "\n  mutation AddCartProduct($productId: ID!) {\n    addToCart(productId: $productId) { ...ShopperCartDetails }\n  }\n": typeof types.AddCartProductDocument,
    "\n  mutation AddShoppingListToCart($listId: ID!, $storeId: ID!) {\n    addShoppingListToCart(listId: $listId, storeId: $storeId) { ...ShopperCartDetails }\n  }\n": typeof types.AddShoppingListToCartDocument,
    "\n  mutation ChangeCartQuantity($productId: ID, $packageId: ID, $quantity: Int!) {\n    setCartItemQuantity(productId: $productId, packageId: $packageId, quantity: $quantity) { ...ShopperCartDetails }\n  }\n": typeof types.ChangeCartQuantityDocument,
    "\n  mutation RemoveCartLine($productId: ID, $packageId: ID) {\n    removeFromCart(productId: $productId, packageId: $packageId) { ...ShopperCartDetails }\n  }\n": typeof types.RemoveCartLineDocument,
    "\n  mutation StartNewStoreCart {\n    clearCart\n  }\n": typeof types.StartNewStoreCartDocument,
    "\n  mutation SubmitShopperCheckout($input: CheckoutCartInput!) {\n    checkoutCart(input: $input) {\n      id number mode status total deliveryFee paymentMethod paymentStatus checkoutUrl\n    }\n  }\n": typeof types.SubmitShopperCheckoutDocument,
    "\n  query StorefrontCategories {\n    categories {\n      id\n      name\n      icon\n      sortOrder\n    }\n  }\n": typeof types.StorefrontCategoriesDocument,
    "\n  query StorefrontProducts($storeId: ID, $categoryId: ID, $search: String, $offset: Int!, $limit: Int!) {\n    products(storeId: $storeId, categoryId: $categoryId, search: $search, offset: $offset, limit: $limit) {\n      store { id name }\n      id\n      name\n      price\n      effectivePrice\n      activeDiscountPercent\n      stock\n      imageUrl\n      category {\n        id\n        name\n      }\n    }\n  }\n": typeof types.StorefrontProductsDocument,
    "\n  query StorefrontContent($storeId: ID!) {\n    storefrontContent(storeId: $storeId) {\n      banners { id slot storeId imageUrl imageAlt actionLabel productId collectionId startsAt endsAt isActive }\n      collections { id name slug description storeId rule categoryId productIds imageUrl imageAlt sortOrder startsAt endsAt isActive }\n      portfolios { id name slug description storeId collectionId imageUrl imageAlt sortOrder startsAt endsAt isActive }\n    }\n  }\n": typeof types.StorefrontContentDocument,
    "\n  query CollectionProducts($collectionId: ID!, $storeId: ID!, $offset: Int!, $limit: Int!) {\n    collectionProducts(collectionId: $collectionId, storeId: $storeId, offset: $offset, limit: $limit) {\n      id name price effectivePrice activeDiscountPercent stock imageUrl\n      store { id name }\n      category { id name }\n    }\n  }\n": typeof types.CollectionProductsDocument,
    "\n  query ProductById($id: ID!) {\n    product(id: $id) {\n      id name description price effectivePrice activeDiscountPercent stock imageUrl unit isActive\n      store { id name }\n      category { id name }\n    }\n  }\n": typeof types.ProductByIdDocument,
    "\n  query AdminProducts($storeId: ID) {\n    products(storeId: $storeId, activeOnly: false, limit: 100, offset: 0) {\n      id name description price imageUrl unit stock isActive\n      store { id name }\n      category { id name }\n    }\n  }\n": typeof types.AdminProductsDocument,
    "\n  query AdminCollections($storeId: ID, $activeOnly: Boolean!) {\n    commercialCollections(storeId: $storeId, activeOnly: $activeOnly) { id name slug description storeId rule categoryId productIds imageUrl imageAlt sortOrder startsAt endsAt isActive }\n  }\n": typeof types.AdminCollectionsDocument,
    "\n  query AdminPortfolios($storeId: ID, $activeOnly: Boolean!) {\n    portfolios(storeId: $storeId, activeOnly: $activeOnly) { id name slug description storeId collectionId imageUrl imageAlt sortOrder startsAt endsAt isActive }\n  }\n": typeof types.AdminPortfoliosDocument,
    "\n  query AdminBanners($storeId: ID) {\n    homeBanners(storeId: $storeId) { id slot storeId imageUrl imageAlt actionLabel productId collectionId startsAt endsAt isActive }\n  }\n": typeof types.AdminBannersDocument,
    "\n  query AdminCatalogContent($storeId: ID) {\n    products(storeId: $storeId, activeOnly: false, limit: 100, offset: 0) {\n      id name description price imageUrl unit stock isActive\n      discounts { id percent label startsAt endsAt isCurrent }\n      store { id name }\n      category { id name }\n    }\n    packages(storeId: $storeId, activeOnly: false) {\n      id name description price imageUrl isActive availableStock alaCarteTotal savings\n      store { id name }\n      items { productId quantity product { id name imageUrl isActive } }\n    }\n    categories { id name icon sortOrder }\n    commercialCollections(storeId: $storeId, activeOnly: false) { id name slug description storeId rule categoryId productIds imageUrl imageAlt sortOrder startsAt endsAt isActive }\n    portfolios(storeId: $storeId, activeOnly: false) { id name slug description storeId collectionId imageUrl imageAlt sortOrder startsAt endsAt isActive }\n    homeBanners(storeId: $storeId) { id slot storeId imageUrl imageAlt actionLabel productId collectionId startsAt endsAt isActive }\n  }\n": typeof types.AdminCatalogContentDocument,
    "\n  query AdminSalesReport($from: DateTime!, $to: DateTime!, $storeId: ID) {\n    salesReport(from: $from, to: $to, storeId: $storeId) {\n      storeId storeName type itemId name quantity revenue orderCount\n    }\n  }\n": typeof types.AdminSalesReportDocument,
    "\n  query AdminPackageComponentDemand($from: DateTime!, $to: DateTime!, $storeId: ID) {\n    packageComponentDemand(from: $from, to: $to, storeId: $storeId) {\n      storeId storeName productId name quantityNeeded packagesSold inPackages\n    }\n  }\n": typeof types.AdminPackageComponentDemandDocument,
    "\n  mutation CreatePackage($input: PackageInput!) {\n    createPackage(input: $input) { id name description price imageUrl isActive availableStock store { id name } items { productId quantity product { id name } } }\n  }\n": typeof types.CreatePackageDocument,
    "\n  mutation UpdatePackage($id: ID!, $input: PackageUpdateInput!) {\n    updatePackage(id: $id, input: $input) { id name description price imageUrl isActive availableStock store { id name } items { productId quantity product { id name } } }\n  }\n": typeof types.UpdatePackageDocument,
    "\n  mutation SetPackageActive($id: ID!, $active: Boolean!) {\n    setPackageActive(id: $id, active: $active) { id isActive }\n  }\n": typeof types.SetPackageActiveDocument,
    "\n  mutation AddProductDiscount($productId: ID!, $input: DiscountInput!) {\n    addProductDiscount(productId: $productId, input: $input) {\n      id discounts { id percent label startsAt endsAt isCurrent }\n    }\n  }\n": typeof types.AddProductDiscountDocument,
    "\n  mutation RemoveProductDiscount($productId: ID!, $discountId: ID!) {\n    removeProductDiscount(productId: $productId, discountId: $discountId) {\n      id discounts { id percent label startsAt endsAt isCurrent }\n    }\n  }\n": typeof types.RemoveProductDiscountDocument,
    "\n  mutation UploadCatalogImage($storeId: ID!, $dataUrl: String!) {\n    uploadCatalogImage(storeId: $storeId, dataUrl: $dataUrl) { url publicId }\n  }\n": typeof types.UploadCatalogImageDocument,
    "\n  mutation CreateProduct($input: ProductInput!) {\n    createProduct(input: $input) { id name description price imageUrl unit stock isActive store { id name } category { id name } }\n  }\n": typeof types.CreateProductDocument,
    "\n  mutation UpdateProduct($id: ID!, $input: ProductUpdateInput!) {\n    updateProduct(id: $id, input: $input) { id name description price imageUrl unit stock isActive store { id name } category { id name } }\n  }\n": typeof types.UpdateProductDocument,
    "\n  mutation SetProductActive($id: ID!, $active: Boolean!) {\n    setProductActive(id: $id, active: $active) { id isActive }\n  }\n": typeof types.SetProductActiveDocument,
    "\n  mutation CreateCommercialCollection($input: CommercialCollectionInput!) {\n    createCommercialCollection(input: $input) { id }\n  }\n": typeof types.CreateCommercialCollectionDocument,
    "\n  mutation UpdateCommercialCollection($id: ID!, $input: CommercialCollectionInput!) {\n    updateCommercialCollection(id: $id, input: $input) { id }\n  }\n": typeof types.UpdateCommercialCollectionDocument,
    "\n  mutation SetCommercialCollectionActive($id: ID!, $active: Boolean!) {\n    setCommercialCollectionActive(id: $id, active: $active) { id isActive }\n  }\n": typeof types.SetCommercialCollectionActiveDocument,
    "\n  mutation CreatePortfolio($input: PortfolioInput!) {\n    createPortfolio(input: $input) { id }\n  }\n": typeof types.CreatePortfolioDocument,
    "\n  mutation UpdatePortfolio($id: ID!, $input: PortfolioInput!) {\n    updatePortfolio(id: $id, input: $input) { id }\n  }\n": typeof types.UpdatePortfolioDocument,
    "\n  mutation SetPortfolioActive($id: ID!, $active: Boolean!) {\n    setPortfolioActive(id: $id, active: $active) { id isActive }\n  }\n": typeof types.SetPortfolioActiveDocument,
    "\n  mutation SaveHomeBanner($input: HomeBannerInput!) {\n    saveHomeBanner(input: $input) { id slot isActive }\n  }\n": typeof types.SaveHomeBannerDocument,
    "\n  mutation SetHomeBannerActive($id: ID!, $active: Boolean!) {\n    setHomeBannerActive(id: $id, active: $active) { id isActive }\n  }\n": typeof types.SetHomeBannerActiveDocument,
    "\n  mutation Login($input: LoginInput!) {\n    login(input: $input) {\n      token\n      expiresIn\n      refreshToken\n      user {\n        id\n        name\n        email\n        role\n      }\n      access {\n        userId\n        role\n        permissions\n        stores {\n          id\n          name\n        }\n        degraded\n      }\n      menu {\n        id\n        title\n        order\n        path\n        children {\n          id\n          title\n          order\n          path\n          children {\n            id\n            title\n            order\n            path\n          }\n        }\n      }\n    }\n  }\n": typeof types.LoginDocument,
    "\n  mutation RefreshSession($token: String!) {\n    refreshToken(token: $token) { token expiresIn refreshToken }\n  }\n": typeof types.RefreshSessionDocument,
    "\n  mutation RegisterCustomer($input: CreateUserInput!) {\n    registerCustomer(input: $input) { accepted }\n  }\n": typeof types.RegisterCustomerDocument,
    "\n  mutation VerifyCustomerEmail($token: String!) {\n    verifyCustomerEmail(token: $token)\n  }\n": typeof types.VerifyCustomerEmailDocument,
    "\n  mutation ResendCustomerVerification($email: String!) {\n    resendCustomerVerification(email: $email)\n  }\n": typeof types.ResendCustomerVerificationDocument,
    "\n  mutation UpdateCustomerProfile($name: String!) {\n    updateCustomerProfile(name: $name) { id name email role }\n  }\n": typeof types.UpdateCustomerProfileDocument,
    "\n  mutation RequestCustomerEmailChange($email: String!) {\n    requestCustomerEmailChange(email: $email)\n  }\n": typeof types.RequestCustomerEmailChangeDocument,
    "\n  mutation ChangeCustomerPassword($currentPassword: String!, $newPassword: String!) {\n    changeCustomerPassword(currentPassword: $currentPassword, newPassword: $newPassword)\n  }\n": typeof types.ChangeCustomerPasswordDocument,
    "\n  mutation RequestPasswordRecovery($email: String!) {\n    requestPasswordRecovery(email: $email) { accepted }\n  }\n": typeof types.RequestPasswordRecoveryDocument,
    "\n  mutation ResetPassword($token: String!, $newPassword: String!) {\n    resetPassword(token: $token, newPassword: $newPassword)\n  }\n": typeof types.ResetPasswordDocument,
    "\n  mutation Logout {\n    logout\n  }\n": typeof types.LogoutDocument,
    "\n  query Session {\n    me {\n      id\n      name\n      email\n      role\n    }\n    myAccess {\n      userId\n      role\n      permissions\n      stores {\n        id\n        name\n      }\n      degraded\n    }\n    myMenu {\n      id\n      title\n      order\n      path\n      children {\n        id\n        title\n        order\n        path\n        children {\n          id\n          title\n          order\n          path\n        }\n      }\n    }\n  }\n": typeof types.SessionDocument,
    "\n  query Stores {\n    stores {\n      id\n      name\n    }\n  }\n": typeof types.StoresDocument,
    "\n  query AdminStores($activeOnly: Boolean!) {\n    stores(activeOnly: $activeOnly) {\n      id name phone schedule isActive deliveryFee freeDeliveryThreshold\n      address { street city state zipCode lat lng }\n    }\n  }\n": typeof types.AdminStoresDocument,
    "\n  query AdminAssignableStores($activeOnly: Boolean!) {\n    stores(activeOnly: $activeOnly) { id name isActive address { street city } }\n  }\n": typeof types.AdminAssignableStoresDocument,
    "\n  query PickupStore($id: ID!) {\n    store(id: $id) {\n      id name\n      pickupConfig { enabled timeZone slotMinutes capacityPerSlot leadMinutes hours { dayOfWeek open close } }\n    }\n  }\n": typeof types.PickupStoreDocument,
    "\n  mutation CreateStore($input: StoreInput!) {\n    createStore(input: $input) {\n      id name phone schedule isActive deliveryFee freeDeliveryThreshold\n      address { street city state zipCode lat lng }\n    }\n  }\n": typeof types.CreateStoreDocument,
    "\n  mutation UpdateStore($id: ID!, $input: StoreUpdateInput!) {\n    updateStore(id: $id, input: $input) {\n      id name phone schedule isActive deliveryFee freeDeliveryThreshold\n      pickupConfig { enabled timeZone slotMinutes capacityPerSlot leadMinutes hours { dayOfWeek open close } }\n      address { street city state zipCode lat lng }\n    }\n  }\n": typeof types.UpdateStoreDocument,
    "\n  query AdminUsers($limit: Int!, $offset: Int!) {\n    users(limit: $limit, offset: $offset) {\n      id name email role isActive createdAt\n    }\n  }\n": typeof types.AdminUsersDocument,
    "\n  query StoreStaff($storeId: ID!, $limit: Int!, $offset: Int!) {\n    storeStaff(storeId: $storeId, limit: $limit, offset: $offset) {\n      id name email role isActive\n    }\n  }\n": typeof types.StoreStaffDocument,
    "\n  mutation AssignStoreStaffByEmail($email: String!, $storeId: ID!, $role: UserRole!) {\n    assignStoreStaffByEmail(email: $email, storeId: $storeId, role: $role) {\n      userId role permissions degraded stores { id name }\n    }\n  }\n": typeof types.AssignStoreStaffByEmailDocument,
    "\n  mutation AssignStoreStaffRole($userId: ID!, $storeId: ID!, $role: UserRole!) {\n    assignStoreStaffRole(userId: $userId, storeId: $storeId, role: $role) {\n      userId role permissions degraded stores { id name }\n    }\n  }\n": typeof types.AssignStoreStaffRoleDocument,
    "\n  mutation RemoveStoreStaff($userId: ID!, $storeId: ID!) {\n    removeStoreStaff(userId: $userId, storeId: $storeId) {\n      userId role permissions degraded stores { id name }\n    }\n  }\n": typeof types.RemoveStoreStaffDocument,
    "\n  query AdminUserAccess($userId: ID!) {\n    userAccess(userId: $userId) {\n      userId role permissions degraded\n      stores { id name isActive address { street city } }\n    }\n  }\n": typeof types.AdminUserAccessDocument,
    "\n  query AdminRoles {\n    roles { name description inherits permissions effectivePermissions userCount }\n  }\n": typeof types.AdminRolesDocument,
    "\n  mutation AssignUserRole($userId: ID!, $role: UserRole!) {\n    assignRole(userId: $userId, role: $role) {\n      userId role permissions degraded stores { id name isActive address { street city } }\n    }\n  }\n": typeof types.AssignUserRoleDocument,
    "\n  mutation SetUserActive($userId: ID!, $active: Boolean!) {\n    setUserActive(userId: $userId, active: $active) {\n      id name email role isActive createdAt\n    }\n  }\n": typeof types.SetUserActiveDocument,
    "\n  mutation AssignUserToStore($userId: ID!, $storeId: ID!) {\n    assignUserToStore(userId: $userId, storeId: $storeId) {\n      userId role permissions degraded stores { id name isActive address { street city } }\n    }\n  }\n": typeof types.AssignUserToStoreDocument,
    "\n  mutation RemoveUserFromStore($userId: ID!, $storeId: ID!) {\n    removeUserFromStore(userId: $userId, storeId: $storeId) {\n      userId role permissions degraded stores { id name isActive address { street city } }\n    }\n  }\n": typeof types.RemoveUserFromStoreDocument,
    "\n  query BranchOrders($storeId: ID, $status: OrderStatus, $limit: Int, $offset: Int) {\n    orders(storeId: $storeId, status: $status, limit: $limit, offset: $offset) {\n      id\n      number\n      status\n      mode\n      createdAt\n      total\n      paymentMethod\n      paymentStatus\n      user {\n        id\n        name\n      }\n      store {\n        id\n        name\n      }\n      items {\n        quantity\n      }\n    }\n  }\n": typeof types.BranchOrdersDocument,
    "\n  query BranchOrder($id: ID!) {\n    order(id: $id) {\n      id\n      number\n      status\n      mode\n      createdAt\n      updatedAt\n      subtotal\n      discountTotal\n      deliveryFee\n      total\n      notes\n      paymentMethod\n      paymentStatus\n      user {\n        id\n        name\n      email\n      }\n      store {\n        id\n        name\n      }\n      deliveryAddress {\n        street\n        city\n        state\n        zipCode\n      }\n      items {\n        type\n        name\n        unit\n        quantity\n        unitPrice\n        discountPercent\n        lineDiscount\n        lineTotal\n        contents {\n          quantity\n          product {\n            id\n            name\n            unit\n          }\n        }\n      }\n    }\n  }\n": typeof types.BranchOrderDocument,
    "\n  query ShopperOrders($userId: ID!, $limit: Int, $offset: Int) {\n    orders(userId: $userId, limit: $limit, offset: $offset) {\n      id\n      number\n      status\n      mode\n      createdAt\n      total\n      paymentMethod\n      paymentStatus\n      store { id name }\n      items { quantity }\n    }\n  }\n": typeof types.ShopperOrdersDocument,
    "\n  query ShopperOrder($id: ID!) {\n    order(id: $id) {\n      id\n      number\n      status\n      mode\n      createdAt\n      subtotal\n      deliveryFee\n      total\n      paymentMethod\n      paymentStatus\n      paymentExpiresAt\n      checkoutUrl\n      store { id name }\n      items { name quantity unit unitPrice lineTotal }\n    }\n  }\n": typeof types.ShopperOrderDocument,
    "\n  mutation UpdateOrderStatus($id: ID!, $status: OrderStatus!) {\n    updateOrderStatus(id: $id, status: $status) {\n      id\n      status\n      updatedAt\n    }\n  }\n": typeof types.UpdateOrderStatusDocument,
    "\n  mutation CancelOrder($id: ID!) {\n    cancelOrder(id: $id) {\n      id\n      status\n      updatedAt\n    }\n  }\n": typeof types.CancelOrderDocument,
    "\n  query InventoryStore($storeId: ID!) {\n    store(id: $storeId) {\n      id\n      categories {\n        id\n        name\n      }\n      packages(activeOnly: false) {\n        id\n        name\n        isActive\n        availableStock\n        items {\n          quantity\n          product {\n            id\n            name\n            stock\n            unit\n            isActive\n          }\n        }\n      }\n    }\n  }\n": typeof types.InventoryStoreDocument,
    "\n  query InventoryProducts($storeId: ID!, $categoryId: ID, $search: String, $limit: Int, $offset: Int) {\n    store(id: $storeId) {\n      id\n      products(categoryId: $categoryId, search: $search, activeOnly: false, limit: $limit, offset: $offset) {\n        id\n        name\n        price\n        unit\n        stock\n        isActive\n        category {\n          id\n          name\n        }\n      }\n    }\n  }\n": typeof types.InventoryProductsDocument,
    "\n  mutation SetProductStock($id: ID!, $stock: Int!) {\n    setProductStock(id: $id, stock: $stock) {\n      id\n      stock\n    }\n  }\n": typeof types.SetProductStockDocument,
    "\n  query ShopperLists($userId: ID!) {\n    shoppingLists(userId: $userId) {\n      id name items {\n        quantity\n        product { id name store { id name isActive } }\n        package { id name store { id name isActive } }\n      }\n    }\n  }\n": typeof types.ShopperListsDocument,
    "\n  mutation CreateShopperList($input: ShoppingListInput!) {\n    createShoppingList(input: $input) {\n      id name items { quantity product { id name } package { id name } }\n    }\n  }\n": typeof types.CreateShopperListDocument,
    "\n  mutation AddShopperListProduct($listId: ID!, $productId: ID!, $quantity: Int!) {\n    addItemToShoppingList(listId: $listId, productId: $productId, quantity: $quantity) {\n      id name items { quantity product { id name } package { id name } }\n    }\n  }\n": typeof types.AddShopperListProductDocument,
    "\n  mutation RemoveShopperListProduct($listId: ID!, $productId: ID!) {\n    removeItemFromShoppingList(listId: $listId, productId: $productId) {\n      id name items { quantity product { id name } package { id name } }\n    }\n  }\n": typeof types.RemoveShopperListProductDocument,
    "\n  mutation DeleteShopperList($id: ID!) {\n    deleteShoppingList(id: $id)\n  }\n": typeof types.DeleteShopperListDocument,
    "\n  query ShopperAddresses {\n    me {\n      id\n      addresses { id label street city state zipCode isDefault }\n      defaultAddress { id label street city state zipCode isDefault }\n    }\n  }\n": typeof types.ShopperAddressesDocument,
    "\n  mutation AddSavedAddress($userId: ID!, $address: AddressInput!) {\n    addUserAddress(userId: $userId, address: $address) {\n      id addresses { id label street city state zipCode isDefault }\n    }\n  }\n": typeof types.AddSavedAddressDocument,
    "\n  mutation UpdateSavedAddress($userId: ID!, $addressId: ID!, $address: AddressInput!) {\n    updateUserAddress(userId: $userId, addressId: $addressId, address: $address) {\n      id addresses { id label street city state zipCode isDefault }\n    }\n  }\n": typeof types.UpdateSavedAddressDocument,
    "\n  mutation SetDefaultSavedAddress($userId: ID!, $addressId: ID!) {\n    setDefaultAddress(userId: $userId, addressId: $addressId) {\n      id addresses { id label street city state zipCode isDefault }\n    }\n  }\n": typeof types.SetDefaultSavedAddressDocument,
    "\n  mutation RemoveSavedAddress($userId: ID!, $addressId: ID!) {\n    removeUserAddress(userId: $userId, addressId: $addressId) {\n      id addresses { id label street city state zipCode isDefault }\n    }\n  }\n": typeof types.RemoveSavedAddressDocument,
    "\n  query AdminAuditSummary($day: String) {\n    auditSummary(day: $day) { category type total failures }\n  }\n": typeof types.AdminAuditSummaryDocument,
    "\n  query AdminAuditEvents($category: AuditCategory!, $day: String, $limit: Int) {\n    auditEvents(category: $category, day: $day, limit: $limit) {\n      id type category actorId actorRole targetType targetId success reason occurredAt\n    }\n  }\n": typeof types.AdminAuditEventsDocument,
    "\n  query AdminAuditByActor($actorId: ID!, $limit: Int) {\n    auditByActor(actorId: $actorId, limit: $limit) {\n      id type category actorId actorRole targetType targetId success reason occurredAt\n    }\n  }\n": typeof types.AdminAuditByActorDocument,
    "\n  query AdminAuditByTarget($targetType: String!, $targetId: ID!, $limit: Int) {\n    auditByTarget(targetType: $targetType, targetId: $targetId, limit: $limit) {\n      id type category actorId actorRole targetType targetId success reason occurredAt\n    }\n  }\n": typeof types.AdminAuditByTargetDocument,
    "\n  query DeliveryMapOrders($storeId: ID) {\n    orders(storeId: $storeId, status: IN_DELIVERY, limit: 100, offset: 0) {\n      id number mode status\n      store { id name }\n      driver { id name }\n      driverLocation { lat lng updatedAt ageSeconds }\n    }\n  }\n": typeof types.DeliveryMapOrdersDocument,
    "\n  query StoreInvitation($token: String!) {\n    storeInvitation(token: $token) {\n      kind\n      role\n      email\n      name\n      tradeName\n      stores { id name }\n      accountExists\n      privacyNoticeRequired\n      privacyNoticeVersion\n      expiresAt\n    }\n  }\n": typeof types.StoreInvitationDocument,
    "\n  mutation AcceptStoreInvitation($input: AcceptStoreInvitationInput!) {\n    acceptStoreInvitation(input: $input) {\n      token\n      expiresIn\n      refreshToken\n      user { id name email role }\n      access { userId role permissions stores { id name } degraded }\n      menu {\n        id title order path\n        children { id title order path children { id title order path } }\n      }\n    }\n  }\n": typeof types.AcceptStoreInvitationDocument,
    "\n  mutation AcceptStoreInvitationForAccount($token: String!, $privacyNotice: LegalConsentInput) {\n    acceptStoreInvitationForAccount(token: $token, privacyNotice: $privacyNotice) {\n      token\n      expiresIn\n      refreshToken\n      user { id name email role }\n      access { userId role permissions stores { id name } degraded }\n      menu {\n        id title order path\n        children { id title order path children { id title order path } }\n      }\n    }\n  }\n": typeof types.AcceptStoreInvitationForAccountDocument,
    "\n  query StoreInvitations($storeId: ID!) {\n    storeInvitations(storeId: $storeId) {\n      id kind role email name status expired expiresAt emailStatus\n    }\n  }\n": typeof types.StoreInvitationsDocument,
    "\n  mutation ReissueStoreInvitation($id: ID!) {\n    reissueStoreInvitation(id: $id) { id status expired expiresAt emailStatus }\n  }\n": typeof types.ReissueStoreInvitationDocument,
    "\n  query StorePaymentAccount($storeId: ID!) {\n    storePaymentAccount(storeId: $storeId) {\n      storeId connected transfersStatus payoutsStatus requirementsDue cardPaymentsEnabled syncedAt\n    }\n  }\n": typeof types.StorePaymentAccountDocument,
    "\n  mutation CreateStorePaymentOnboardingSession($storeId: ID!) {\n    createStorePaymentOnboardingSession(storeId: $storeId) { clientSecret publishableKey expiresAt }\n  }\n": typeof types.CreateStorePaymentOnboardingSessionDocument,
    "\n  mutation CreateStorePaymentDashboardLink($storeId: ID!) {\n    createStorePaymentDashboardLink(storeId: $storeId) { url expiresAt }\n  }\n": typeof types.CreateStorePaymentDashboardLinkDocument,
    "\n  mutation RefreshStorePaymentAccount($storeId: ID!) {\n    refreshStorePaymentAccount(storeId: $storeId) {\n      storeId connected transfersStatus payoutsStatus requirementsDue cardPaymentsEnabled syncedAt\n    }\n  }\n": typeof types.RefreshStorePaymentAccountDocument,
    "\n  fragment StoreApplicationView on StoreApplication {\n    id\n    status\n    applicantEmail\n    editable\n    statusHistory { status at reason }\n    company {\n      personType legalName tradeName rfc taxRegime invoiceEmail scianCode website socialLinks\n      fiscalAddress { street exteriorNumber interiorNumber neighborhood municipality state postalCode }\n      incorporationDeed { deedNumber notaryName notaryNumber date mercantileFolio }\n    }\n    legalRepresentative {\n      firstName lastName secondLastName curp birthDate position email mobilePhone\n      idDocument { type numberMasked }\n      powerOfAttorney { deedNumber notaryName date }\n    }\n    branches {\n      name phone pickupEnabled deliveryEnabled deliveryFee freeDeliveryThreshold\n      address { street exteriorNumber interiorNumber neighborhood municipality state postalCode lat lng }\n      weeklySchedule { dayOfWeek open close }\n      sanitaryPermit { type number }\n    }\n    bank { bankName clabeMasked accountHolder resolvedBank { code name } }\n    employees { name email phone role branchIndexes vehicleType driverLicenseNumber }\n    consents { kind currentVersion acceptedVersion upToDate }\n    documents { kind branchIndex status required contentType bytes issuedOn uploadedAt }\n    warnings { code field }\n    submittedAt\n  }\n": typeof types.StoreApplicationViewFragmentDoc,
    "\n  mutation StartStoreApplication($email: String!) {\n    startStoreApplication(email: $email) { accepted }\n  }\n": typeof types.StartStoreApplicationDocument,
    "\n  mutation VerifyStoreApplicationEmail($email: String!, $code: String!) {\n    verifyStoreApplicationEmail(email: $email, code: $code) { token expiresAt }\n  }\n": typeof types.VerifyStoreApplicationEmailDocument,
    "\n  mutation SaveStoreApplicationDraft($token: String!, $input: StoreApplicationInput!) {\n    saveStoreApplicationDraft(token: $token, input: $input) { ...StoreApplicationView }\n  }\n": typeof types.SaveStoreApplicationDraftDocument,
    "\n  mutation SubmitStoreApplication($token: String!) {\n    submitStoreApplication(token: $token) { ...StoreApplicationView }\n  }\n": typeof types.SubmitStoreApplicationDocument,
    "\n  query StoreApplicationStatus($token: String!) {\n    storeApplicationStatus(token: $token) { ...StoreApplicationView }\n  }\n": typeof types.StoreApplicationStatusDocument,
    "\n  mutation RequestStoreApplicationUpload($token: String!, $kind: StoreApplicationDocumentKind!, $branchIndex: Int, $contentType: String!, $size: Int!, $issuedOn: String) {\n    requestStoreApplicationUpload(token: $token, kind: $kind, branchIndex: $branchIndex, contentType: $contentType, size: $size, issuedOn: $issuedOn) {\n      uploadId uploadUrl expiresAt maxBytes\n      fields { name value }\n    }\n  }\n": typeof types.RequestStoreApplicationUploadDocument,
    "\n  mutation ConfirmStoreApplicationUpload($token: String!, $uploadId: ID!) {\n    confirmStoreApplicationUpload(token: $token, uploadId: $uploadId) { ...StoreApplicationView }\n  }\n": typeof types.ConfirmStoreApplicationUploadDocument,
    "\n  mutation RemoveStoreApplicationDocument($token: String!, $kind: StoreApplicationDocumentKind!, $branchIndex: Int) {\n    removeStoreApplicationDocument(token: $token, kind: $kind, branchIndex: $branchIndex) { ...StoreApplicationView }\n  }\n": typeof types.RemoveStoreApplicationDocumentDocument,
};
const documents: Documents = {
    "\n  fragment ApplicationReviewDetail on StoreApplicationReview {\n    id\n    status\n    applicantEmail\n    submittedAt\n    createdAt\n    updatedAt\n    reviewer { id name }\n    statusHistory {\n      status at reason actorId actorName\n      reasons { section field message }\n    }\n    company {\n      personType legalName tradeName rfc taxRegime invoiceEmail scianCode website socialLinks\n      fiscalAddress { street exteriorNumber interiorNumber neighborhood municipality state postalCode }\n      incorporationDeed { deedNumber notaryName notaryNumber date mercantileFolio }\n    }\n    legalRepresentative {\n      firstName lastName secondLastName curp birthDate position email mobilePhone\n      idDocument { type numberMasked }\n      powerOfAttorney { deedNumber notaryName date }\n    }\n    branches {\n      name phone pickupEnabled deliveryEnabled deliveryFee freeDeliveryThreshold\n      address { street exteriorNumber interiorNumber neighborhood municipality state postalCode }\n      weeklySchedule { dayOfWeek open close }\n      sanitaryPermit { type number }\n    }\n    bank { bankName clabeMasked accountHolder resolvedBank { code name } }\n    employees { name email phone role branchIndexes vehicleType driverLicenseNumber }\n    consents { kind currentVersion acceptedVersion acceptedAt upToDate }\n    documents { kind branchIndex status required contentType bytes issuedOn uploadedAt }\n    warnings { code field }\n    approval { startedAt completedAt complete storeIds ownerUserId ownerExistingAccount }\n  }\n": types.ApplicationReviewDetailFragmentDoc,
    "\n  query StoreApplications($status: StoreApplicationStatus, $search: String, $limit: Int!, $offset: Int!) {\n    storeApplications(status: $status, search: $search, limit: $limit, offset: $offset) {\n      total\n      items {\n        id status applicantEmail tradeName legalName rfc personType branchCount employeeCount submittedAt createdAt updatedAt\n        reviewer { id name }\n      }\n    }\n  }\n": types.StoreApplicationsDocument,
    "\n  query StoreApplicationReview($id: ID!) {\n    storeApplication(id: $id) { ...ApplicationReviewDetail }\n  }\n": types.StoreApplicationReviewDocument,
    "\n  query PendingStoreApplicationsCount {\n    pendingStoreApplicationsCount\n  }\n": types.PendingStoreApplicationsCountDocument,
    "\n  query StoreApplicationDocumentUrl($id: ID!, $kind: StoreApplicationDocumentKind!, $branchIndex: Int) {\n    storeApplicationDocumentUrl(id: $id, kind: $kind, branchIndex: $branchIndex) { url expiresAt }\n  }\n": types.StoreApplicationDocumentUrlDocument,
    "\n  mutation StartStoreApplicationReview($id: ID!) {\n    startStoreApplicationReview(id: $id) { ...ApplicationReviewDetail }\n  }\n": types.StartStoreApplicationReviewDocument,
    "\n  mutation RequestStoreApplicationChanges($id: ID!, $reasons: [StoreApplicationChangeReasonInput!]!) {\n    requestStoreApplicationChanges(id: $id, reasons: $reasons) { ...ApplicationReviewDetail }\n  }\n": types.RequestStoreApplicationChangesDocument,
    "\n  mutation RejectStoreApplication($id: ID!, $reason: String!) {\n    rejectStoreApplication(id: $id, reason: $reason) { ...ApplicationReviewDetail }\n  }\n": types.RejectStoreApplicationDocument,
    "\n  mutation ApproveStoreApplication($id: ID!) {\n    approveStoreApplication(id: $id) {\n      storeIds ownerUserId provisioningComplete\n      notices { code email role }\n      application { ...ApplicationReviewDetail }\n    }\n  }\n": types.ApproveStoreApplicationDocument,
    "\n  fragment ShopperCartDetails on Cart {\n    store { id name deliveryFee freeDeliveryThreshold acceptsCardPayments }\n    itemCount\n    items { available quantity product { id name imageUrl } package { id name imageUrl } }\n    unavailable { productId packageId name quantity reason availableQuantity }\n    quoteError\n    quote { total subtotal deliveryFee mode quoteId }\n  }\n": types.ShopperCartDetailsFragmentDoc,
    "\n  query ShopperCart($mode: OrderMode) {\n    cart(mode: $mode) { ...ShopperCartDetails }\n  }\n": types.ShopperCartDocument,
    "\n  query ReviewShopperCart($mode: OrderMode) {\n    cart(mode: $mode) {\n      quoteError\n      unavailable { productId packageId name quantity reason availableQuantity }\n      quote { quoteId }\n    }\n  }\n": types.ReviewShopperCartDocument,
    "\n  mutation AddCartProduct($productId: ID!) {\n    addToCart(productId: $productId) { ...ShopperCartDetails }\n  }\n": types.AddCartProductDocument,
    "\n  mutation AddShoppingListToCart($listId: ID!, $storeId: ID!) {\n    addShoppingListToCart(listId: $listId, storeId: $storeId) { ...ShopperCartDetails }\n  }\n": types.AddShoppingListToCartDocument,
    "\n  mutation ChangeCartQuantity($productId: ID, $packageId: ID, $quantity: Int!) {\n    setCartItemQuantity(productId: $productId, packageId: $packageId, quantity: $quantity) { ...ShopperCartDetails }\n  }\n": types.ChangeCartQuantityDocument,
    "\n  mutation RemoveCartLine($productId: ID, $packageId: ID) {\n    removeFromCart(productId: $productId, packageId: $packageId) { ...ShopperCartDetails }\n  }\n": types.RemoveCartLineDocument,
    "\n  mutation StartNewStoreCart {\n    clearCart\n  }\n": types.StartNewStoreCartDocument,
    "\n  mutation SubmitShopperCheckout($input: CheckoutCartInput!) {\n    checkoutCart(input: $input) {\n      id number mode status total deliveryFee paymentMethod paymentStatus checkoutUrl\n    }\n  }\n": types.SubmitShopperCheckoutDocument,
    "\n  query StorefrontCategories {\n    categories {\n      id\n      name\n      icon\n      sortOrder\n    }\n  }\n": types.StorefrontCategoriesDocument,
    "\n  query StorefrontProducts($storeId: ID, $categoryId: ID, $search: String, $offset: Int!, $limit: Int!) {\n    products(storeId: $storeId, categoryId: $categoryId, search: $search, offset: $offset, limit: $limit) {\n      store { id name }\n      id\n      name\n      price\n      effectivePrice\n      activeDiscountPercent\n      stock\n      imageUrl\n      category {\n        id\n        name\n      }\n    }\n  }\n": types.StorefrontProductsDocument,
    "\n  query StorefrontContent($storeId: ID!) {\n    storefrontContent(storeId: $storeId) {\n      banners { id slot storeId imageUrl imageAlt actionLabel productId collectionId startsAt endsAt isActive }\n      collections { id name slug description storeId rule categoryId productIds imageUrl imageAlt sortOrder startsAt endsAt isActive }\n      portfolios { id name slug description storeId collectionId imageUrl imageAlt sortOrder startsAt endsAt isActive }\n    }\n  }\n": types.StorefrontContentDocument,
    "\n  query CollectionProducts($collectionId: ID!, $storeId: ID!, $offset: Int!, $limit: Int!) {\n    collectionProducts(collectionId: $collectionId, storeId: $storeId, offset: $offset, limit: $limit) {\n      id name price effectivePrice activeDiscountPercent stock imageUrl\n      store { id name }\n      category { id name }\n    }\n  }\n": types.CollectionProductsDocument,
    "\n  query ProductById($id: ID!) {\n    product(id: $id) {\n      id name description price effectivePrice activeDiscountPercent stock imageUrl unit isActive\n      store { id name }\n      category { id name }\n    }\n  }\n": types.ProductByIdDocument,
    "\n  query AdminProducts($storeId: ID) {\n    products(storeId: $storeId, activeOnly: false, limit: 100, offset: 0) {\n      id name description price imageUrl unit stock isActive\n      store { id name }\n      category { id name }\n    }\n  }\n": types.AdminProductsDocument,
    "\n  query AdminCollections($storeId: ID, $activeOnly: Boolean!) {\n    commercialCollections(storeId: $storeId, activeOnly: $activeOnly) { id name slug description storeId rule categoryId productIds imageUrl imageAlt sortOrder startsAt endsAt isActive }\n  }\n": types.AdminCollectionsDocument,
    "\n  query AdminPortfolios($storeId: ID, $activeOnly: Boolean!) {\n    portfolios(storeId: $storeId, activeOnly: $activeOnly) { id name slug description storeId collectionId imageUrl imageAlt sortOrder startsAt endsAt isActive }\n  }\n": types.AdminPortfoliosDocument,
    "\n  query AdminBanners($storeId: ID) {\n    homeBanners(storeId: $storeId) { id slot storeId imageUrl imageAlt actionLabel productId collectionId startsAt endsAt isActive }\n  }\n": types.AdminBannersDocument,
    "\n  query AdminCatalogContent($storeId: ID) {\n    products(storeId: $storeId, activeOnly: false, limit: 100, offset: 0) {\n      id name description price imageUrl unit stock isActive\n      discounts { id percent label startsAt endsAt isCurrent }\n      store { id name }\n      category { id name }\n    }\n    packages(storeId: $storeId, activeOnly: false) {\n      id name description price imageUrl isActive availableStock alaCarteTotal savings\n      store { id name }\n      items { productId quantity product { id name imageUrl isActive } }\n    }\n    categories { id name icon sortOrder }\n    commercialCollections(storeId: $storeId, activeOnly: false) { id name slug description storeId rule categoryId productIds imageUrl imageAlt sortOrder startsAt endsAt isActive }\n    portfolios(storeId: $storeId, activeOnly: false) { id name slug description storeId collectionId imageUrl imageAlt sortOrder startsAt endsAt isActive }\n    homeBanners(storeId: $storeId) { id slot storeId imageUrl imageAlt actionLabel productId collectionId startsAt endsAt isActive }\n  }\n": types.AdminCatalogContentDocument,
    "\n  query AdminSalesReport($from: DateTime!, $to: DateTime!, $storeId: ID) {\n    salesReport(from: $from, to: $to, storeId: $storeId) {\n      storeId storeName type itemId name quantity revenue orderCount\n    }\n  }\n": types.AdminSalesReportDocument,
    "\n  query AdminPackageComponentDemand($from: DateTime!, $to: DateTime!, $storeId: ID) {\n    packageComponentDemand(from: $from, to: $to, storeId: $storeId) {\n      storeId storeName productId name quantityNeeded packagesSold inPackages\n    }\n  }\n": types.AdminPackageComponentDemandDocument,
    "\n  mutation CreatePackage($input: PackageInput!) {\n    createPackage(input: $input) { id name description price imageUrl isActive availableStock store { id name } items { productId quantity product { id name } } }\n  }\n": types.CreatePackageDocument,
    "\n  mutation UpdatePackage($id: ID!, $input: PackageUpdateInput!) {\n    updatePackage(id: $id, input: $input) { id name description price imageUrl isActive availableStock store { id name } items { productId quantity product { id name } } }\n  }\n": types.UpdatePackageDocument,
    "\n  mutation SetPackageActive($id: ID!, $active: Boolean!) {\n    setPackageActive(id: $id, active: $active) { id isActive }\n  }\n": types.SetPackageActiveDocument,
    "\n  mutation AddProductDiscount($productId: ID!, $input: DiscountInput!) {\n    addProductDiscount(productId: $productId, input: $input) {\n      id discounts { id percent label startsAt endsAt isCurrent }\n    }\n  }\n": types.AddProductDiscountDocument,
    "\n  mutation RemoveProductDiscount($productId: ID!, $discountId: ID!) {\n    removeProductDiscount(productId: $productId, discountId: $discountId) {\n      id discounts { id percent label startsAt endsAt isCurrent }\n    }\n  }\n": types.RemoveProductDiscountDocument,
    "\n  mutation UploadCatalogImage($storeId: ID!, $dataUrl: String!) {\n    uploadCatalogImage(storeId: $storeId, dataUrl: $dataUrl) { url publicId }\n  }\n": types.UploadCatalogImageDocument,
    "\n  mutation CreateProduct($input: ProductInput!) {\n    createProduct(input: $input) { id name description price imageUrl unit stock isActive store { id name } category { id name } }\n  }\n": types.CreateProductDocument,
    "\n  mutation UpdateProduct($id: ID!, $input: ProductUpdateInput!) {\n    updateProduct(id: $id, input: $input) { id name description price imageUrl unit stock isActive store { id name } category { id name } }\n  }\n": types.UpdateProductDocument,
    "\n  mutation SetProductActive($id: ID!, $active: Boolean!) {\n    setProductActive(id: $id, active: $active) { id isActive }\n  }\n": types.SetProductActiveDocument,
    "\n  mutation CreateCommercialCollection($input: CommercialCollectionInput!) {\n    createCommercialCollection(input: $input) { id }\n  }\n": types.CreateCommercialCollectionDocument,
    "\n  mutation UpdateCommercialCollection($id: ID!, $input: CommercialCollectionInput!) {\n    updateCommercialCollection(id: $id, input: $input) { id }\n  }\n": types.UpdateCommercialCollectionDocument,
    "\n  mutation SetCommercialCollectionActive($id: ID!, $active: Boolean!) {\n    setCommercialCollectionActive(id: $id, active: $active) { id isActive }\n  }\n": types.SetCommercialCollectionActiveDocument,
    "\n  mutation CreatePortfolio($input: PortfolioInput!) {\n    createPortfolio(input: $input) { id }\n  }\n": types.CreatePortfolioDocument,
    "\n  mutation UpdatePortfolio($id: ID!, $input: PortfolioInput!) {\n    updatePortfolio(id: $id, input: $input) { id }\n  }\n": types.UpdatePortfolioDocument,
    "\n  mutation SetPortfolioActive($id: ID!, $active: Boolean!) {\n    setPortfolioActive(id: $id, active: $active) { id isActive }\n  }\n": types.SetPortfolioActiveDocument,
    "\n  mutation SaveHomeBanner($input: HomeBannerInput!) {\n    saveHomeBanner(input: $input) { id slot isActive }\n  }\n": types.SaveHomeBannerDocument,
    "\n  mutation SetHomeBannerActive($id: ID!, $active: Boolean!) {\n    setHomeBannerActive(id: $id, active: $active) { id isActive }\n  }\n": types.SetHomeBannerActiveDocument,
    "\n  mutation Login($input: LoginInput!) {\n    login(input: $input) {\n      token\n      expiresIn\n      refreshToken\n      user {\n        id\n        name\n        email\n        role\n      }\n      access {\n        userId\n        role\n        permissions\n        stores {\n          id\n          name\n        }\n        degraded\n      }\n      menu {\n        id\n        title\n        order\n        path\n        children {\n          id\n          title\n          order\n          path\n          children {\n            id\n            title\n            order\n            path\n          }\n        }\n      }\n    }\n  }\n": types.LoginDocument,
    "\n  mutation RefreshSession($token: String!) {\n    refreshToken(token: $token) { token expiresIn refreshToken }\n  }\n": types.RefreshSessionDocument,
    "\n  mutation RegisterCustomer($input: CreateUserInput!) {\n    registerCustomer(input: $input) { accepted }\n  }\n": types.RegisterCustomerDocument,
    "\n  mutation VerifyCustomerEmail($token: String!) {\n    verifyCustomerEmail(token: $token)\n  }\n": types.VerifyCustomerEmailDocument,
    "\n  mutation ResendCustomerVerification($email: String!) {\n    resendCustomerVerification(email: $email)\n  }\n": types.ResendCustomerVerificationDocument,
    "\n  mutation UpdateCustomerProfile($name: String!) {\n    updateCustomerProfile(name: $name) { id name email role }\n  }\n": types.UpdateCustomerProfileDocument,
    "\n  mutation RequestCustomerEmailChange($email: String!) {\n    requestCustomerEmailChange(email: $email)\n  }\n": types.RequestCustomerEmailChangeDocument,
    "\n  mutation ChangeCustomerPassword($currentPassword: String!, $newPassword: String!) {\n    changeCustomerPassword(currentPassword: $currentPassword, newPassword: $newPassword)\n  }\n": types.ChangeCustomerPasswordDocument,
    "\n  mutation RequestPasswordRecovery($email: String!) {\n    requestPasswordRecovery(email: $email) { accepted }\n  }\n": types.RequestPasswordRecoveryDocument,
    "\n  mutation ResetPassword($token: String!, $newPassword: String!) {\n    resetPassword(token: $token, newPassword: $newPassword)\n  }\n": types.ResetPasswordDocument,
    "\n  mutation Logout {\n    logout\n  }\n": types.LogoutDocument,
    "\n  query Session {\n    me {\n      id\n      name\n      email\n      role\n    }\n    myAccess {\n      userId\n      role\n      permissions\n      stores {\n        id\n        name\n      }\n      degraded\n    }\n    myMenu {\n      id\n      title\n      order\n      path\n      children {\n        id\n        title\n        order\n        path\n        children {\n          id\n          title\n          order\n          path\n        }\n      }\n    }\n  }\n": types.SessionDocument,
    "\n  query Stores {\n    stores {\n      id\n      name\n    }\n  }\n": types.StoresDocument,
    "\n  query AdminStores($activeOnly: Boolean!) {\n    stores(activeOnly: $activeOnly) {\n      id name phone schedule isActive deliveryFee freeDeliveryThreshold\n      address { street city state zipCode lat lng }\n    }\n  }\n": types.AdminStoresDocument,
    "\n  query AdminAssignableStores($activeOnly: Boolean!) {\n    stores(activeOnly: $activeOnly) { id name isActive address { street city } }\n  }\n": types.AdminAssignableStoresDocument,
    "\n  query PickupStore($id: ID!) {\n    store(id: $id) {\n      id name\n      pickupConfig { enabled timeZone slotMinutes capacityPerSlot leadMinutes hours { dayOfWeek open close } }\n    }\n  }\n": types.PickupStoreDocument,
    "\n  mutation CreateStore($input: StoreInput!) {\n    createStore(input: $input) {\n      id name phone schedule isActive deliveryFee freeDeliveryThreshold\n      address { street city state zipCode lat lng }\n    }\n  }\n": types.CreateStoreDocument,
    "\n  mutation UpdateStore($id: ID!, $input: StoreUpdateInput!) {\n    updateStore(id: $id, input: $input) {\n      id name phone schedule isActive deliveryFee freeDeliveryThreshold\n      pickupConfig { enabled timeZone slotMinutes capacityPerSlot leadMinutes hours { dayOfWeek open close } }\n      address { street city state zipCode lat lng }\n    }\n  }\n": types.UpdateStoreDocument,
    "\n  query AdminUsers($limit: Int!, $offset: Int!) {\n    users(limit: $limit, offset: $offset) {\n      id name email role isActive createdAt\n    }\n  }\n": types.AdminUsersDocument,
    "\n  query StoreStaff($storeId: ID!, $limit: Int!, $offset: Int!) {\n    storeStaff(storeId: $storeId, limit: $limit, offset: $offset) {\n      id name email role isActive\n    }\n  }\n": types.StoreStaffDocument,
    "\n  mutation AssignStoreStaffByEmail($email: String!, $storeId: ID!, $role: UserRole!) {\n    assignStoreStaffByEmail(email: $email, storeId: $storeId, role: $role) {\n      userId role permissions degraded stores { id name }\n    }\n  }\n": types.AssignStoreStaffByEmailDocument,
    "\n  mutation AssignStoreStaffRole($userId: ID!, $storeId: ID!, $role: UserRole!) {\n    assignStoreStaffRole(userId: $userId, storeId: $storeId, role: $role) {\n      userId role permissions degraded stores { id name }\n    }\n  }\n": types.AssignStoreStaffRoleDocument,
    "\n  mutation RemoveStoreStaff($userId: ID!, $storeId: ID!) {\n    removeStoreStaff(userId: $userId, storeId: $storeId) {\n      userId role permissions degraded stores { id name }\n    }\n  }\n": types.RemoveStoreStaffDocument,
    "\n  query AdminUserAccess($userId: ID!) {\n    userAccess(userId: $userId) {\n      userId role permissions degraded\n      stores { id name isActive address { street city } }\n    }\n  }\n": types.AdminUserAccessDocument,
    "\n  query AdminRoles {\n    roles { name description inherits permissions effectivePermissions userCount }\n  }\n": types.AdminRolesDocument,
    "\n  mutation AssignUserRole($userId: ID!, $role: UserRole!) {\n    assignRole(userId: $userId, role: $role) {\n      userId role permissions degraded stores { id name isActive address { street city } }\n    }\n  }\n": types.AssignUserRoleDocument,
    "\n  mutation SetUserActive($userId: ID!, $active: Boolean!) {\n    setUserActive(userId: $userId, active: $active) {\n      id name email role isActive createdAt\n    }\n  }\n": types.SetUserActiveDocument,
    "\n  mutation AssignUserToStore($userId: ID!, $storeId: ID!) {\n    assignUserToStore(userId: $userId, storeId: $storeId) {\n      userId role permissions degraded stores { id name isActive address { street city } }\n    }\n  }\n": types.AssignUserToStoreDocument,
    "\n  mutation RemoveUserFromStore($userId: ID!, $storeId: ID!) {\n    removeUserFromStore(userId: $userId, storeId: $storeId) {\n      userId role permissions degraded stores { id name isActive address { street city } }\n    }\n  }\n": types.RemoveUserFromStoreDocument,
    "\n  query BranchOrders($storeId: ID, $status: OrderStatus, $limit: Int, $offset: Int) {\n    orders(storeId: $storeId, status: $status, limit: $limit, offset: $offset) {\n      id\n      number\n      status\n      mode\n      createdAt\n      total\n      paymentMethod\n      paymentStatus\n      user {\n        id\n        name\n      }\n      store {\n        id\n        name\n      }\n      items {\n        quantity\n      }\n    }\n  }\n": types.BranchOrdersDocument,
    "\n  query BranchOrder($id: ID!) {\n    order(id: $id) {\n      id\n      number\n      status\n      mode\n      createdAt\n      updatedAt\n      subtotal\n      discountTotal\n      deliveryFee\n      total\n      notes\n      paymentMethod\n      paymentStatus\n      user {\n        id\n        name\n      email\n      }\n      store {\n        id\n        name\n      }\n      deliveryAddress {\n        street\n        city\n        state\n        zipCode\n      }\n      items {\n        type\n        name\n        unit\n        quantity\n        unitPrice\n        discountPercent\n        lineDiscount\n        lineTotal\n        contents {\n          quantity\n          product {\n            id\n            name\n            unit\n          }\n        }\n      }\n    }\n  }\n": types.BranchOrderDocument,
    "\n  query ShopperOrders($userId: ID!, $limit: Int, $offset: Int) {\n    orders(userId: $userId, limit: $limit, offset: $offset) {\n      id\n      number\n      status\n      mode\n      createdAt\n      total\n      paymentMethod\n      paymentStatus\n      store { id name }\n      items { quantity }\n    }\n  }\n": types.ShopperOrdersDocument,
    "\n  query ShopperOrder($id: ID!) {\n    order(id: $id) {\n      id\n      number\n      status\n      mode\n      createdAt\n      subtotal\n      deliveryFee\n      total\n      paymentMethod\n      paymentStatus\n      paymentExpiresAt\n      checkoutUrl\n      store { id name }\n      items { name quantity unit unitPrice lineTotal }\n    }\n  }\n": types.ShopperOrderDocument,
    "\n  mutation UpdateOrderStatus($id: ID!, $status: OrderStatus!) {\n    updateOrderStatus(id: $id, status: $status) {\n      id\n      status\n      updatedAt\n    }\n  }\n": types.UpdateOrderStatusDocument,
    "\n  mutation CancelOrder($id: ID!) {\n    cancelOrder(id: $id) {\n      id\n      status\n      updatedAt\n    }\n  }\n": types.CancelOrderDocument,
    "\n  query InventoryStore($storeId: ID!) {\n    store(id: $storeId) {\n      id\n      categories {\n        id\n        name\n      }\n      packages(activeOnly: false) {\n        id\n        name\n        isActive\n        availableStock\n        items {\n          quantity\n          product {\n            id\n            name\n            stock\n            unit\n            isActive\n          }\n        }\n      }\n    }\n  }\n": types.InventoryStoreDocument,
    "\n  query InventoryProducts($storeId: ID!, $categoryId: ID, $search: String, $limit: Int, $offset: Int) {\n    store(id: $storeId) {\n      id\n      products(categoryId: $categoryId, search: $search, activeOnly: false, limit: $limit, offset: $offset) {\n        id\n        name\n        price\n        unit\n        stock\n        isActive\n        category {\n          id\n          name\n        }\n      }\n    }\n  }\n": types.InventoryProductsDocument,
    "\n  mutation SetProductStock($id: ID!, $stock: Int!) {\n    setProductStock(id: $id, stock: $stock) {\n      id\n      stock\n    }\n  }\n": types.SetProductStockDocument,
    "\n  query ShopperLists($userId: ID!) {\n    shoppingLists(userId: $userId) {\n      id name items {\n        quantity\n        product { id name store { id name isActive } }\n        package { id name store { id name isActive } }\n      }\n    }\n  }\n": types.ShopperListsDocument,
    "\n  mutation CreateShopperList($input: ShoppingListInput!) {\n    createShoppingList(input: $input) {\n      id name items { quantity product { id name } package { id name } }\n    }\n  }\n": types.CreateShopperListDocument,
    "\n  mutation AddShopperListProduct($listId: ID!, $productId: ID!, $quantity: Int!) {\n    addItemToShoppingList(listId: $listId, productId: $productId, quantity: $quantity) {\n      id name items { quantity product { id name } package { id name } }\n    }\n  }\n": types.AddShopperListProductDocument,
    "\n  mutation RemoveShopperListProduct($listId: ID!, $productId: ID!) {\n    removeItemFromShoppingList(listId: $listId, productId: $productId) {\n      id name items { quantity product { id name } package { id name } }\n    }\n  }\n": types.RemoveShopperListProductDocument,
    "\n  mutation DeleteShopperList($id: ID!) {\n    deleteShoppingList(id: $id)\n  }\n": types.DeleteShopperListDocument,
    "\n  query ShopperAddresses {\n    me {\n      id\n      addresses { id label street city state zipCode isDefault }\n      defaultAddress { id label street city state zipCode isDefault }\n    }\n  }\n": types.ShopperAddressesDocument,
    "\n  mutation AddSavedAddress($userId: ID!, $address: AddressInput!) {\n    addUserAddress(userId: $userId, address: $address) {\n      id addresses { id label street city state zipCode isDefault }\n    }\n  }\n": types.AddSavedAddressDocument,
    "\n  mutation UpdateSavedAddress($userId: ID!, $addressId: ID!, $address: AddressInput!) {\n    updateUserAddress(userId: $userId, addressId: $addressId, address: $address) {\n      id addresses { id label street city state zipCode isDefault }\n    }\n  }\n": types.UpdateSavedAddressDocument,
    "\n  mutation SetDefaultSavedAddress($userId: ID!, $addressId: ID!) {\n    setDefaultAddress(userId: $userId, addressId: $addressId) {\n      id addresses { id label street city state zipCode isDefault }\n    }\n  }\n": types.SetDefaultSavedAddressDocument,
    "\n  mutation RemoveSavedAddress($userId: ID!, $addressId: ID!) {\n    removeUserAddress(userId: $userId, addressId: $addressId) {\n      id addresses { id label street city state zipCode isDefault }\n    }\n  }\n": types.RemoveSavedAddressDocument,
    "\n  query AdminAuditSummary($day: String) {\n    auditSummary(day: $day) { category type total failures }\n  }\n": types.AdminAuditSummaryDocument,
    "\n  query AdminAuditEvents($category: AuditCategory!, $day: String, $limit: Int) {\n    auditEvents(category: $category, day: $day, limit: $limit) {\n      id type category actorId actorRole targetType targetId success reason occurredAt\n    }\n  }\n": types.AdminAuditEventsDocument,
    "\n  query AdminAuditByActor($actorId: ID!, $limit: Int) {\n    auditByActor(actorId: $actorId, limit: $limit) {\n      id type category actorId actorRole targetType targetId success reason occurredAt\n    }\n  }\n": types.AdminAuditByActorDocument,
    "\n  query AdminAuditByTarget($targetType: String!, $targetId: ID!, $limit: Int) {\n    auditByTarget(targetType: $targetType, targetId: $targetId, limit: $limit) {\n      id type category actorId actorRole targetType targetId success reason occurredAt\n    }\n  }\n": types.AdminAuditByTargetDocument,
    "\n  query DeliveryMapOrders($storeId: ID) {\n    orders(storeId: $storeId, status: IN_DELIVERY, limit: 100, offset: 0) {\n      id number mode status\n      store { id name }\n      driver { id name }\n      driverLocation { lat lng updatedAt ageSeconds }\n    }\n  }\n": types.DeliveryMapOrdersDocument,
    "\n  query StoreInvitation($token: String!) {\n    storeInvitation(token: $token) {\n      kind\n      role\n      email\n      name\n      tradeName\n      stores { id name }\n      accountExists\n      privacyNoticeRequired\n      privacyNoticeVersion\n      expiresAt\n    }\n  }\n": types.StoreInvitationDocument,
    "\n  mutation AcceptStoreInvitation($input: AcceptStoreInvitationInput!) {\n    acceptStoreInvitation(input: $input) {\n      token\n      expiresIn\n      refreshToken\n      user { id name email role }\n      access { userId role permissions stores { id name } degraded }\n      menu {\n        id title order path\n        children { id title order path children { id title order path } }\n      }\n    }\n  }\n": types.AcceptStoreInvitationDocument,
    "\n  mutation AcceptStoreInvitationForAccount($token: String!, $privacyNotice: LegalConsentInput) {\n    acceptStoreInvitationForAccount(token: $token, privacyNotice: $privacyNotice) {\n      token\n      expiresIn\n      refreshToken\n      user { id name email role }\n      access { userId role permissions stores { id name } degraded }\n      menu {\n        id title order path\n        children { id title order path children { id title order path } }\n      }\n    }\n  }\n": types.AcceptStoreInvitationForAccountDocument,
    "\n  query StoreInvitations($storeId: ID!) {\n    storeInvitations(storeId: $storeId) {\n      id kind role email name status expired expiresAt emailStatus\n    }\n  }\n": types.StoreInvitationsDocument,
    "\n  mutation ReissueStoreInvitation($id: ID!) {\n    reissueStoreInvitation(id: $id) { id status expired expiresAt emailStatus }\n  }\n": types.ReissueStoreInvitationDocument,
    "\n  query StorePaymentAccount($storeId: ID!) {\n    storePaymentAccount(storeId: $storeId) {\n      storeId connected transfersStatus payoutsStatus requirementsDue cardPaymentsEnabled syncedAt\n    }\n  }\n": types.StorePaymentAccountDocument,
    "\n  mutation CreateStorePaymentOnboardingSession($storeId: ID!) {\n    createStorePaymentOnboardingSession(storeId: $storeId) { clientSecret publishableKey expiresAt }\n  }\n": types.CreateStorePaymentOnboardingSessionDocument,
    "\n  mutation CreateStorePaymentDashboardLink($storeId: ID!) {\n    createStorePaymentDashboardLink(storeId: $storeId) { url expiresAt }\n  }\n": types.CreateStorePaymentDashboardLinkDocument,
    "\n  mutation RefreshStorePaymentAccount($storeId: ID!) {\n    refreshStorePaymentAccount(storeId: $storeId) {\n      storeId connected transfersStatus payoutsStatus requirementsDue cardPaymentsEnabled syncedAt\n    }\n  }\n": types.RefreshStorePaymentAccountDocument,
    "\n  fragment StoreApplicationView on StoreApplication {\n    id\n    status\n    applicantEmail\n    editable\n    statusHistory { status at reason }\n    company {\n      personType legalName tradeName rfc taxRegime invoiceEmail scianCode website socialLinks\n      fiscalAddress { street exteriorNumber interiorNumber neighborhood municipality state postalCode }\n      incorporationDeed { deedNumber notaryName notaryNumber date mercantileFolio }\n    }\n    legalRepresentative {\n      firstName lastName secondLastName curp birthDate position email mobilePhone\n      idDocument { type numberMasked }\n      powerOfAttorney { deedNumber notaryName date }\n    }\n    branches {\n      name phone pickupEnabled deliveryEnabled deliveryFee freeDeliveryThreshold\n      address { street exteriorNumber interiorNumber neighborhood municipality state postalCode lat lng }\n      weeklySchedule { dayOfWeek open close }\n      sanitaryPermit { type number }\n    }\n    bank { bankName clabeMasked accountHolder resolvedBank { code name } }\n    employees { name email phone role branchIndexes vehicleType driverLicenseNumber }\n    consents { kind currentVersion acceptedVersion upToDate }\n    documents { kind branchIndex status required contentType bytes issuedOn uploadedAt }\n    warnings { code field }\n    submittedAt\n  }\n": types.StoreApplicationViewFragmentDoc,
    "\n  mutation StartStoreApplication($email: String!) {\n    startStoreApplication(email: $email) { accepted }\n  }\n": types.StartStoreApplicationDocument,
    "\n  mutation VerifyStoreApplicationEmail($email: String!, $code: String!) {\n    verifyStoreApplicationEmail(email: $email, code: $code) { token expiresAt }\n  }\n": types.VerifyStoreApplicationEmailDocument,
    "\n  mutation SaveStoreApplicationDraft($token: String!, $input: StoreApplicationInput!) {\n    saveStoreApplicationDraft(token: $token, input: $input) { ...StoreApplicationView }\n  }\n": types.SaveStoreApplicationDraftDocument,
    "\n  mutation SubmitStoreApplication($token: String!) {\n    submitStoreApplication(token: $token) { ...StoreApplicationView }\n  }\n": types.SubmitStoreApplicationDocument,
    "\n  query StoreApplicationStatus($token: String!) {\n    storeApplicationStatus(token: $token) { ...StoreApplicationView }\n  }\n": types.StoreApplicationStatusDocument,
    "\n  mutation RequestStoreApplicationUpload($token: String!, $kind: StoreApplicationDocumentKind!, $branchIndex: Int, $contentType: String!, $size: Int!, $issuedOn: String) {\n    requestStoreApplicationUpload(token: $token, kind: $kind, branchIndex: $branchIndex, contentType: $contentType, size: $size, issuedOn: $issuedOn) {\n      uploadId uploadUrl expiresAt maxBytes\n      fields { name value }\n    }\n  }\n": types.RequestStoreApplicationUploadDocument,
    "\n  mutation ConfirmStoreApplicationUpload($token: String!, $uploadId: ID!) {\n    confirmStoreApplicationUpload(token: $token, uploadId: $uploadId) { ...StoreApplicationView }\n  }\n": types.ConfirmStoreApplicationUploadDocument,
    "\n  mutation RemoveStoreApplicationDocument($token: String!, $kind: StoreApplicationDocumentKind!, $branchIndex: Int) {\n    removeStoreApplicationDocument(token: $token, kind: $kind, branchIndex: $branchIndex) { ...StoreApplicationView }\n  }\n": types.RemoveStoreApplicationDocumentDocument,
};

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown;

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment ApplicationReviewDetail on StoreApplicationReview {\n    id\n    status\n    applicantEmail\n    submittedAt\n    createdAt\n    updatedAt\n    reviewer { id name }\n    statusHistory {\n      status at reason actorId actorName\n      reasons { section field message }\n    }\n    company {\n      personType legalName tradeName rfc taxRegime invoiceEmail scianCode website socialLinks\n      fiscalAddress { street exteriorNumber interiorNumber neighborhood municipality state postalCode }\n      incorporationDeed { deedNumber notaryName notaryNumber date mercantileFolio }\n    }\n    legalRepresentative {\n      firstName lastName secondLastName curp birthDate position email mobilePhone\n      idDocument { type numberMasked }\n      powerOfAttorney { deedNumber notaryName date }\n    }\n    branches {\n      name phone pickupEnabled deliveryEnabled deliveryFee freeDeliveryThreshold\n      address { street exteriorNumber interiorNumber neighborhood municipality state postalCode }\n      weeklySchedule { dayOfWeek open close }\n      sanitaryPermit { type number }\n    }\n    bank { bankName clabeMasked accountHolder resolvedBank { code name } }\n    employees { name email phone role branchIndexes vehicleType driverLicenseNumber }\n    consents { kind currentVersion acceptedVersion acceptedAt upToDate }\n    documents { kind branchIndex status required contentType bytes issuedOn uploadedAt }\n    warnings { code field }\n    approval { startedAt completedAt complete storeIds ownerUserId ownerExistingAccount }\n  }\n"): (typeof documents)["\n  fragment ApplicationReviewDetail on StoreApplicationReview {\n    id\n    status\n    applicantEmail\n    submittedAt\n    createdAt\n    updatedAt\n    reviewer { id name }\n    statusHistory {\n      status at reason actorId actorName\n      reasons { section field message }\n    }\n    company {\n      personType legalName tradeName rfc taxRegime invoiceEmail scianCode website socialLinks\n      fiscalAddress { street exteriorNumber interiorNumber neighborhood municipality state postalCode }\n      incorporationDeed { deedNumber notaryName notaryNumber date mercantileFolio }\n    }\n    legalRepresentative {\n      firstName lastName secondLastName curp birthDate position email mobilePhone\n      idDocument { type numberMasked }\n      powerOfAttorney { deedNumber notaryName date }\n    }\n    branches {\n      name phone pickupEnabled deliveryEnabled deliveryFee freeDeliveryThreshold\n      address { street exteriorNumber interiorNumber neighborhood municipality state postalCode }\n      weeklySchedule { dayOfWeek open close }\n      sanitaryPermit { type number }\n    }\n    bank { bankName clabeMasked accountHolder resolvedBank { code name } }\n    employees { name email phone role branchIndexes vehicleType driverLicenseNumber }\n    consents { kind currentVersion acceptedVersion acceptedAt upToDate }\n    documents { kind branchIndex status required contentType bytes issuedOn uploadedAt }\n    warnings { code field }\n    approval { startedAt completedAt complete storeIds ownerUserId ownerExistingAccount }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query StoreApplications($status: StoreApplicationStatus, $search: String, $limit: Int!, $offset: Int!) {\n    storeApplications(status: $status, search: $search, limit: $limit, offset: $offset) {\n      total\n      items {\n        id status applicantEmail tradeName legalName rfc personType branchCount employeeCount submittedAt createdAt updatedAt\n        reviewer { id name }\n      }\n    }\n  }\n"): (typeof documents)["\n  query StoreApplications($status: StoreApplicationStatus, $search: String, $limit: Int!, $offset: Int!) {\n    storeApplications(status: $status, search: $search, limit: $limit, offset: $offset) {\n      total\n      items {\n        id status applicantEmail tradeName legalName rfc personType branchCount employeeCount submittedAt createdAt updatedAt\n        reviewer { id name }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query StoreApplicationReview($id: ID!) {\n    storeApplication(id: $id) { ...ApplicationReviewDetail }\n  }\n"): (typeof documents)["\n  query StoreApplicationReview($id: ID!) {\n    storeApplication(id: $id) { ...ApplicationReviewDetail }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query PendingStoreApplicationsCount {\n    pendingStoreApplicationsCount\n  }\n"): (typeof documents)["\n  query PendingStoreApplicationsCount {\n    pendingStoreApplicationsCount\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query StoreApplicationDocumentUrl($id: ID!, $kind: StoreApplicationDocumentKind!, $branchIndex: Int) {\n    storeApplicationDocumentUrl(id: $id, kind: $kind, branchIndex: $branchIndex) { url expiresAt }\n  }\n"): (typeof documents)["\n  query StoreApplicationDocumentUrl($id: ID!, $kind: StoreApplicationDocumentKind!, $branchIndex: Int) {\n    storeApplicationDocumentUrl(id: $id, kind: $kind, branchIndex: $branchIndex) { url expiresAt }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation StartStoreApplicationReview($id: ID!) {\n    startStoreApplicationReview(id: $id) { ...ApplicationReviewDetail }\n  }\n"): (typeof documents)["\n  mutation StartStoreApplicationReview($id: ID!) {\n    startStoreApplicationReview(id: $id) { ...ApplicationReviewDetail }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RequestStoreApplicationChanges($id: ID!, $reasons: [StoreApplicationChangeReasonInput!]!) {\n    requestStoreApplicationChanges(id: $id, reasons: $reasons) { ...ApplicationReviewDetail }\n  }\n"): (typeof documents)["\n  mutation RequestStoreApplicationChanges($id: ID!, $reasons: [StoreApplicationChangeReasonInput!]!) {\n    requestStoreApplicationChanges(id: $id, reasons: $reasons) { ...ApplicationReviewDetail }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RejectStoreApplication($id: ID!, $reason: String!) {\n    rejectStoreApplication(id: $id, reason: $reason) { ...ApplicationReviewDetail }\n  }\n"): (typeof documents)["\n  mutation RejectStoreApplication($id: ID!, $reason: String!) {\n    rejectStoreApplication(id: $id, reason: $reason) { ...ApplicationReviewDetail }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ApproveStoreApplication($id: ID!) {\n    approveStoreApplication(id: $id) {\n      storeIds ownerUserId provisioningComplete\n      notices { code email role }\n      application { ...ApplicationReviewDetail }\n    }\n  }\n"): (typeof documents)["\n  mutation ApproveStoreApplication($id: ID!) {\n    approveStoreApplication(id: $id) {\n      storeIds ownerUserId provisioningComplete\n      notices { code email role }\n      application { ...ApplicationReviewDetail }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment ShopperCartDetails on Cart {\n    store { id name deliveryFee freeDeliveryThreshold acceptsCardPayments }\n    itemCount\n    items { available quantity product { id name imageUrl } package { id name imageUrl } }\n    unavailable { productId packageId name quantity reason availableQuantity }\n    quoteError\n    quote { total subtotal deliveryFee mode quoteId }\n  }\n"): (typeof documents)["\n  fragment ShopperCartDetails on Cart {\n    store { id name deliveryFee freeDeliveryThreshold acceptsCardPayments }\n    itemCount\n    items { available quantity product { id name imageUrl } package { id name imageUrl } }\n    unavailable { productId packageId name quantity reason availableQuantity }\n    quoteError\n    quote { total subtotal deliveryFee mode quoteId }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ShopperCart($mode: OrderMode) {\n    cart(mode: $mode) { ...ShopperCartDetails }\n  }\n"): (typeof documents)["\n  query ShopperCart($mode: OrderMode) {\n    cart(mode: $mode) { ...ShopperCartDetails }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ReviewShopperCart($mode: OrderMode) {\n    cart(mode: $mode) {\n      quoteError\n      unavailable { productId packageId name quantity reason availableQuantity }\n      quote { quoteId }\n    }\n  }\n"): (typeof documents)["\n  query ReviewShopperCart($mode: OrderMode) {\n    cart(mode: $mode) {\n      quoteError\n      unavailable { productId packageId name quantity reason availableQuantity }\n      quote { quoteId }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AddCartProduct($productId: ID!) {\n    addToCart(productId: $productId) { ...ShopperCartDetails }\n  }\n"): (typeof documents)["\n  mutation AddCartProduct($productId: ID!) {\n    addToCart(productId: $productId) { ...ShopperCartDetails }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AddShoppingListToCart($listId: ID!, $storeId: ID!) {\n    addShoppingListToCart(listId: $listId, storeId: $storeId) { ...ShopperCartDetails }\n  }\n"): (typeof documents)["\n  mutation AddShoppingListToCart($listId: ID!, $storeId: ID!) {\n    addShoppingListToCart(listId: $listId, storeId: $storeId) { ...ShopperCartDetails }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ChangeCartQuantity($productId: ID, $packageId: ID, $quantity: Int!) {\n    setCartItemQuantity(productId: $productId, packageId: $packageId, quantity: $quantity) { ...ShopperCartDetails }\n  }\n"): (typeof documents)["\n  mutation ChangeCartQuantity($productId: ID, $packageId: ID, $quantity: Int!) {\n    setCartItemQuantity(productId: $productId, packageId: $packageId, quantity: $quantity) { ...ShopperCartDetails }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RemoveCartLine($productId: ID, $packageId: ID) {\n    removeFromCart(productId: $productId, packageId: $packageId) { ...ShopperCartDetails }\n  }\n"): (typeof documents)["\n  mutation RemoveCartLine($productId: ID, $packageId: ID) {\n    removeFromCart(productId: $productId, packageId: $packageId) { ...ShopperCartDetails }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation StartNewStoreCart {\n    clearCart\n  }\n"): (typeof documents)["\n  mutation StartNewStoreCart {\n    clearCart\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SubmitShopperCheckout($input: CheckoutCartInput!) {\n    checkoutCart(input: $input) {\n      id number mode status total deliveryFee paymentMethod paymentStatus checkoutUrl\n    }\n  }\n"): (typeof documents)["\n  mutation SubmitShopperCheckout($input: CheckoutCartInput!) {\n    checkoutCart(input: $input) {\n      id number mode status total deliveryFee paymentMethod paymentStatus checkoutUrl\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query StorefrontCategories {\n    categories {\n      id\n      name\n      icon\n      sortOrder\n    }\n  }\n"): (typeof documents)["\n  query StorefrontCategories {\n    categories {\n      id\n      name\n      icon\n      sortOrder\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query StorefrontProducts($storeId: ID, $categoryId: ID, $search: String, $offset: Int!, $limit: Int!) {\n    products(storeId: $storeId, categoryId: $categoryId, search: $search, offset: $offset, limit: $limit) {\n      store { id name }\n      id\n      name\n      price\n      effectivePrice\n      activeDiscountPercent\n      stock\n      imageUrl\n      category {\n        id\n        name\n      }\n    }\n  }\n"): (typeof documents)["\n  query StorefrontProducts($storeId: ID, $categoryId: ID, $search: String, $offset: Int!, $limit: Int!) {\n    products(storeId: $storeId, categoryId: $categoryId, search: $search, offset: $offset, limit: $limit) {\n      store { id name }\n      id\n      name\n      price\n      effectivePrice\n      activeDiscountPercent\n      stock\n      imageUrl\n      category {\n        id\n        name\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query StorefrontContent($storeId: ID!) {\n    storefrontContent(storeId: $storeId) {\n      banners { id slot storeId imageUrl imageAlt actionLabel productId collectionId startsAt endsAt isActive }\n      collections { id name slug description storeId rule categoryId productIds imageUrl imageAlt sortOrder startsAt endsAt isActive }\n      portfolios { id name slug description storeId collectionId imageUrl imageAlt sortOrder startsAt endsAt isActive }\n    }\n  }\n"): (typeof documents)["\n  query StorefrontContent($storeId: ID!) {\n    storefrontContent(storeId: $storeId) {\n      banners { id slot storeId imageUrl imageAlt actionLabel productId collectionId startsAt endsAt isActive }\n      collections { id name slug description storeId rule categoryId productIds imageUrl imageAlt sortOrder startsAt endsAt isActive }\n      portfolios { id name slug description storeId collectionId imageUrl imageAlt sortOrder startsAt endsAt isActive }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query CollectionProducts($collectionId: ID!, $storeId: ID!, $offset: Int!, $limit: Int!) {\n    collectionProducts(collectionId: $collectionId, storeId: $storeId, offset: $offset, limit: $limit) {\n      id name price effectivePrice activeDiscountPercent stock imageUrl\n      store { id name }\n      category { id name }\n    }\n  }\n"): (typeof documents)["\n  query CollectionProducts($collectionId: ID!, $storeId: ID!, $offset: Int!, $limit: Int!) {\n    collectionProducts(collectionId: $collectionId, storeId: $storeId, offset: $offset, limit: $limit) {\n      id name price effectivePrice activeDiscountPercent stock imageUrl\n      store { id name }\n      category { id name }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ProductById($id: ID!) {\n    product(id: $id) {\n      id name description price effectivePrice activeDiscountPercent stock imageUrl unit isActive\n      store { id name }\n      category { id name }\n    }\n  }\n"): (typeof documents)["\n  query ProductById($id: ID!) {\n    product(id: $id) {\n      id name description price effectivePrice activeDiscountPercent stock imageUrl unit isActive\n      store { id name }\n      category { id name }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminProducts($storeId: ID) {\n    products(storeId: $storeId, activeOnly: false, limit: 100, offset: 0) {\n      id name description price imageUrl unit stock isActive\n      store { id name }\n      category { id name }\n    }\n  }\n"): (typeof documents)["\n  query AdminProducts($storeId: ID) {\n    products(storeId: $storeId, activeOnly: false, limit: 100, offset: 0) {\n      id name description price imageUrl unit stock isActive\n      store { id name }\n      category { id name }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminCollections($storeId: ID, $activeOnly: Boolean!) {\n    commercialCollections(storeId: $storeId, activeOnly: $activeOnly) { id name slug description storeId rule categoryId productIds imageUrl imageAlt sortOrder startsAt endsAt isActive }\n  }\n"): (typeof documents)["\n  query AdminCollections($storeId: ID, $activeOnly: Boolean!) {\n    commercialCollections(storeId: $storeId, activeOnly: $activeOnly) { id name slug description storeId rule categoryId productIds imageUrl imageAlt sortOrder startsAt endsAt isActive }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminPortfolios($storeId: ID, $activeOnly: Boolean!) {\n    portfolios(storeId: $storeId, activeOnly: $activeOnly) { id name slug description storeId collectionId imageUrl imageAlt sortOrder startsAt endsAt isActive }\n  }\n"): (typeof documents)["\n  query AdminPortfolios($storeId: ID, $activeOnly: Boolean!) {\n    portfolios(storeId: $storeId, activeOnly: $activeOnly) { id name slug description storeId collectionId imageUrl imageAlt sortOrder startsAt endsAt isActive }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminBanners($storeId: ID) {\n    homeBanners(storeId: $storeId) { id slot storeId imageUrl imageAlt actionLabel productId collectionId startsAt endsAt isActive }\n  }\n"): (typeof documents)["\n  query AdminBanners($storeId: ID) {\n    homeBanners(storeId: $storeId) { id slot storeId imageUrl imageAlt actionLabel productId collectionId startsAt endsAt isActive }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminCatalogContent($storeId: ID) {\n    products(storeId: $storeId, activeOnly: false, limit: 100, offset: 0) {\n      id name description price imageUrl unit stock isActive\n      discounts { id percent label startsAt endsAt isCurrent }\n      store { id name }\n      category { id name }\n    }\n    packages(storeId: $storeId, activeOnly: false) {\n      id name description price imageUrl isActive availableStock alaCarteTotal savings\n      store { id name }\n      items { productId quantity product { id name imageUrl isActive } }\n    }\n    categories { id name icon sortOrder }\n    commercialCollections(storeId: $storeId, activeOnly: false) { id name slug description storeId rule categoryId productIds imageUrl imageAlt sortOrder startsAt endsAt isActive }\n    portfolios(storeId: $storeId, activeOnly: false) { id name slug description storeId collectionId imageUrl imageAlt sortOrder startsAt endsAt isActive }\n    homeBanners(storeId: $storeId) { id slot storeId imageUrl imageAlt actionLabel productId collectionId startsAt endsAt isActive }\n  }\n"): (typeof documents)["\n  query AdminCatalogContent($storeId: ID) {\n    products(storeId: $storeId, activeOnly: false, limit: 100, offset: 0) {\n      id name description price imageUrl unit stock isActive\n      discounts { id percent label startsAt endsAt isCurrent }\n      store { id name }\n      category { id name }\n    }\n    packages(storeId: $storeId, activeOnly: false) {\n      id name description price imageUrl isActive availableStock alaCarteTotal savings\n      store { id name }\n      items { productId quantity product { id name imageUrl isActive } }\n    }\n    categories { id name icon sortOrder }\n    commercialCollections(storeId: $storeId, activeOnly: false) { id name slug description storeId rule categoryId productIds imageUrl imageAlt sortOrder startsAt endsAt isActive }\n    portfolios(storeId: $storeId, activeOnly: false) { id name slug description storeId collectionId imageUrl imageAlt sortOrder startsAt endsAt isActive }\n    homeBanners(storeId: $storeId) { id slot storeId imageUrl imageAlt actionLabel productId collectionId startsAt endsAt isActive }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminSalesReport($from: DateTime!, $to: DateTime!, $storeId: ID) {\n    salesReport(from: $from, to: $to, storeId: $storeId) {\n      storeId storeName type itemId name quantity revenue orderCount\n    }\n  }\n"): (typeof documents)["\n  query AdminSalesReport($from: DateTime!, $to: DateTime!, $storeId: ID) {\n    salesReport(from: $from, to: $to, storeId: $storeId) {\n      storeId storeName type itemId name quantity revenue orderCount\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminPackageComponentDemand($from: DateTime!, $to: DateTime!, $storeId: ID) {\n    packageComponentDemand(from: $from, to: $to, storeId: $storeId) {\n      storeId storeName productId name quantityNeeded packagesSold inPackages\n    }\n  }\n"): (typeof documents)["\n  query AdminPackageComponentDemand($from: DateTime!, $to: DateTime!, $storeId: ID) {\n    packageComponentDemand(from: $from, to: $to, storeId: $storeId) {\n      storeId storeName productId name quantityNeeded packagesSold inPackages\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreatePackage($input: PackageInput!) {\n    createPackage(input: $input) { id name description price imageUrl isActive availableStock store { id name } items { productId quantity product { id name } } }\n  }\n"): (typeof documents)["\n  mutation CreatePackage($input: PackageInput!) {\n    createPackage(input: $input) { id name description price imageUrl isActive availableStock store { id name } items { productId quantity product { id name } } }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdatePackage($id: ID!, $input: PackageUpdateInput!) {\n    updatePackage(id: $id, input: $input) { id name description price imageUrl isActive availableStock store { id name } items { productId quantity product { id name } } }\n  }\n"): (typeof documents)["\n  mutation UpdatePackage($id: ID!, $input: PackageUpdateInput!) {\n    updatePackage(id: $id, input: $input) { id name description price imageUrl isActive availableStock store { id name } items { productId quantity product { id name } } }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetPackageActive($id: ID!, $active: Boolean!) {\n    setPackageActive(id: $id, active: $active) { id isActive }\n  }\n"): (typeof documents)["\n  mutation SetPackageActive($id: ID!, $active: Boolean!) {\n    setPackageActive(id: $id, active: $active) { id isActive }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AddProductDiscount($productId: ID!, $input: DiscountInput!) {\n    addProductDiscount(productId: $productId, input: $input) {\n      id discounts { id percent label startsAt endsAt isCurrent }\n    }\n  }\n"): (typeof documents)["\n  mutation AddProductDiscount($productId: ID!, $input: DiscountInput!) {\n    addProductDiscount(productId: $productId, input: $input) {\n      id discounts { id percent label startsAt endsAt isCurrent }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RemoveProductDiscount($productId: ID!, $discountId: ID!) {\n    removeProductDiscount(productId: $productId, discountId: $discountId) {\n      id discounts { id percent label startsAt endsAt isCurrent }\n    }\n  }\n"): (typeof documents)["\n  mutation RemoveProductDiscount($productId: ID!, $discountId: ID!) {\n    removeProductDiscount(productId: $productId, discountId: $discountId) {\n      id discounts { id percent label startsAt endsAt isCurrent }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UploadCatalogImage($storeId: ID!, $dataUrl: String!) {\n    uploadCatalogImage(storeId: $storeId, dataUrl: $dataUrl) { url publicId }\n  }\n"): (typeof documents)["\n  mutation UploadCatalogImage($storeId: ID!, $dataUrl: String!) {\n    uploadCatalogImage(storeId: $storeId, dataUrl: $dataUrl) { url publicId }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateProduct($input: ProductInput!) {\n    createProduct(input: $input) { id name description price imageUrl unit stock isActive store { id name } category { id name } }\n  }\n"): (typeof documents)["\n  mutation CreateProduct($input: ProductInput!) {\n    createProduct(input: $input) { id name description price imageUrl unit stock isActive store { id name } category { id name } }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateProduct($id: ID!, $input: ProductUpdateInput!) {\n    updateProduct(id: $id, input: $input) { id name description price imageUrl unit stock isActive store { id name } category { id name } }\n  }\n"): (typeof documents)["\n  mutation UpdateProduct($id: ID!, $input: ProductUpdateInput!) {\n    updateProduct(id: $id, input: $input) { id name description price imageUrl unit stock isActive store { id name } category { id name } }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetProductActive($id: ID!, $active: Boolean!) {\n    setProductActive(id: $id, active: $active) { id isActive }\n  }\n"): (typeof documents)["\n  mutation SetProductActive($id: ID!, $active: Boolean!) {\n    setProductActive(id: $id, active: $active) { id isActive }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateCommercialCollection($input: CommercialCollectionInput!) {\n    createCommercialCollection(input: $input) { id }\n  }\n"): (typeof documents)["\n  mutation CreateCommercialCollection($input: CommercialCollectionInput!) {\n    createCommercialCollection(input: $input) { id }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateCommercialCollection($id: ID!, $input: CommercialCollectionInput!) {\n    updateCommercialCollection(id: $id, input: $input) { id }\n  }\n"): (typeof documents)["\n  mutation UpdateCommercialCollection($id: ID!, $input: CommercialCollectionInput!) {\n    updateCommercialCollection(id: $id, input: $input) { id }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetCommercialCollectionActive($id: ID!, $active: Boolean!) {\n    setCommercialCollectionActive(id: $id, active: $active) { id isActive }\n  }\n"): (typeof documents)["\n  mutation SetCommercialCollectionActive($id: ID!, $active: Boolean!) {\n    setCommercialCollectionActive(id: $id, active: $active) { id isActive }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreatePortfolio($input: PortfolioInput!) {\n    createPortfolio(input: $input) { id }\n  }\n"): (typeof documents)["\n  mutation CreatePortfolio($input: PortfolioInput!) {\n    createPortfolio(input: $input) { id }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdatePortfolio($id: ID!, $input: PortfolioInput!) {\n    updatePortfolio(id: $id, input: $input) { id }\n  }\n"): (typeof documents)["\n  mutation UpdatePortfolio($id: ID!, $input: PortfolioInput!) {\n    updatePortfolio(id: $id, input: $input) { id }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetPortfolioActive($id: ID!, $active: Boolean!) {\n    setPortfolioActive(id: $id, active: $active) { id isActive }\n  }\n"): (typeof documents)["\n  mutation SetPortfolioActive($id: ID!, $active: Boolean!) {\n    setPortfolioActive(id: $id, active: $active) { id isActive }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SaveHomeBanner($input: HomeBannerInput!) {\n    saveHomeBanner(input: $input) { id slot isActive }\n  }\n"): (typeof documents)["\n  mutation SaveHomeBanner($input: HomeBannerInput!) {\n    saveHomeBanner(input: $input) { id slot isActive }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetHomeBannerActive($id: ID!, $active: Boolean!) {\n    setHomeBannerActive(id: $id, active: $active) { id isActive }\n  }\n"): (typeof documents)["\n  mutation SetHomeBannerActive($id: ID!, $active: Boolean!) {\n    setHomeBannerActive(id: $id, active: $active) { id isActive }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation Login($input: LoginInput!) {\n    login(input: $input) {\n      token\n      expiresIn\n      refreshToken\n      user {\n        id\n        name\n        email\n        role\n      }\n      access {\n        userId\n        role\n        permissions\n        stores {\n          id\n          name\n        }\n        degraded\n      }\n      menu {\n        id\n        title\n        order\n        path\n        children {\n          id\n          title\n          order\n          path\n          children {\n            id\n            title\n            order\n            path\n          }\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation Login($input: LoginInput!) {\n    login(input: $input) {\n      token\n      expiresIn\n      refreshToken\n      user {\n        id\n        name\n        email\n        role\n      }\n      access {\n        userId\n        role\n        permissions\n        stores {\n          id\n          name\n        }\n        degraded\n      }\n      menu {\n        id\n        title\n        order\n        path\n        children {\n          id\n          title\n          order\n          path\n          children {\n            id\n            title\n            order\n            path\n          }\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RefreshSession($token: String!) {\n    refreshToken(token: $token) { token expiresIn refreshToken }\n  }\n"): (typeof documents)["\n  mutation RefreshSession($token: String!) {\n    refreshToken(token: $token) { token expiresIn refreshToken }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RegisterCustomer($input: CreateUserInput!) {\n    registerCustomer(input: $input) { accepted }\n  }\n"): (typeof documents)["\n  mutation RegisterCustomer($input: CreateUserInput!) {\n    registerCustomer(input: $input) { accepted }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation VerifyCustomerEmail($token: String!) {\n    verifyCustomerEmail(token: $token)\n  }\n"): (typeof documents)["\n  mutation VerifyCustomerEmail($token: String!) {\n    verifyCustomerEmail(token: $token)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ResendCustomerVerification($email: String!) {\n    resendCustomerVerification(email: $email)\n  }\n"): (typeof documents)["\n  mutation ResendCustomerVerification($email: String!) {\n    resendCustomerVerification(email: $email)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateCustomerProfile($name: String!) {\n    updateCustomerProfile(name: $name) { id name email role }\n  }\n"): (typeof documents)["\n  mutation UpdateCustomerProfile($name: String!) {\n    updateCustomerProfile(name: $name) { id name email role }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RequestCustomerEmailChange($email: String!) {\n    requestCustomerEmailChange(email: $email)\n  }\n"): (typeof documents)["\n  mutation RequestCustomerEmailChange($email: String!) {\n    requestCustomerEmailChange(email: $email)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ChangeCustomerPassword($currentPassword: String!, $newPassword: String!) {\n    changeCustomerPassword(currentPassword: $currentPassword, newPassword: $newPassword)\n  }\n"): (typeof documents)["\n  mutation ChangeCustomerPassword($currentPassword: String!, $newPassword: String!) {\n    changeCustomerPassword(currentPassword: $currentPassword, newPassword: $newPassword)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RequestPasswordRecovery($email: String!) {\n    requestPasswordRecovery(email: $email) { accepted }\n  }\n"): (typeof documents)["\n  mutation RequestPasswordRecovery($email: String!) {\n    requestPasswordRecovery(email: $email) { accepted }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ResetPassword($token: String!, $newPassword: String!) {\n    resetPassword(token: $token, newPassword: $newPassword)\n  }\n"): (typeof documents)["\n  mutation ResetPassword($token: String!, $newPassword: String!) {\n    resetPassword(token: $token, newPassword: $newPassword)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation Logout {\n    logout\n  }\n"): (typeof documents)["\n  mutation Logout {\n    logout\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Session {\n    me {\n      id\n      name\n      email\n      role\n    }\n    myAccess {\n      userId\n      role\n      permissions\n      stores {\n        id\n        name\n      }\n      degraded\n    }\n    myMenu {\n      id\n      title\n      order\n      path\n      children {\n        id\n        title\n        order\n        path\n        children {\n          id\n          title\n          order\n          path\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query Session {\n    me {\n      id\n      name\n      email\n      role\n    }\n    myAccess {\n      userId\n      role\n      permissions\n      stores {\n        id\n        name\n      }\n      degraded\n    }\n    myMenu {\n      id\n      title\n      order\n      path\n      children {\n        id\n        title\n        order\n        path\n        children {\n          id\n          title\n          order\n          path\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query Stores {\n    stores {\n      id\n      name\n    }\n  }\n"): (typeof documents)["\n  query Stores {\n    stores {\n      id\n      name\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminStores($activeOnly: Boolean!) {\n    stores(activeOnly: $activeOnly) {\n      id name phone schedule isActive deliveryFee freeDeliveryThreshold\n      address { street city state zipCode lat lng }\n    }\n  }\n"): (typeof documents)["\n  query AdminStores($activeOnly: Boolean!) {\n    stores(activeOnly: $activeOnly) {\n      id name phone schedule isActive deliveryFee freeDeliveryThreshold\n      address { street city state zipCode lat lng }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminAssignableStores($activeOnly: Boolean!) {\n    stores(activeOnly: $activeOnly) { id name isActive address { street city } }\n  }\n"): (typeof documents)["\n  query AdminAssignableStores($activeOnly: Boolean!) {\n    stores(activeOnly: $activeOnly) { id name isActive address { street city } }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query PickupStore($id: ID!) {\n    store(id: $id) {\n      id name\n      pickupConfig { enabled timeZone slotMinutes capacityPerSlot leadMinutes hours { dayOfWeek open close } }\n    }\n  }\n"): (typeof documents)["\n  query PickupStore($id: ID!) {\n    store(id: $id) {\n      id name\n      pickupConfig { enabled timeZone slotMinutes capacityPerSlot leadMinutes hours { dayOfWeek open close } }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateStore($input: StoreInput!) {\n    createStore(input: $input) {\n      id name phone schedule isActive deliveryFee freeDeliveryThreshold\n      address { street city state zipCode lat lng }\n    }\n  }\n"): (typeof documents)["\n  mutation CreateStore($input: StoreInput!) {\n    createStore(input: $input) {\n      id name phone schedule isActive deliveryFee freeDeliveryThreshold\n      address { street city state zipCode lat lng }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateStore($id: ID!, $input: StoreUpdateInput!) {\n    updateStore(id: $id, input: $input) {\n      id name phone schedule isActive deliveryFee freeDeliveryThreshold\n      pickupConfig { enabled timeZone slotMinutes capacityPerSlot leadMinutes hours { dayOfWeek open close } }\n      address { street city state zipCode lat lng }\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateStore($id: ID!, $input: StoreUpdateInput!) {\n    updateStore(id: $id, input: $input) {\n      id name phone schedule isActive deliveryFee freeDeliveryThreshold\n      pickupConfig { enabled timeZone slotMinutes capacityPerSlot leadMinutes hours { dayOfWeek open close } }\n      address { street city state zipCode lat lng }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminUsers($limit: Int!, $offset: Int!) {\n    users(limit: $limit, offset: $offset) {\n      id name email role isActive createdAt\n    }\n  }\n"): (typeof documents)["\n  query AdminUsers($limit: Int!, $offset: Int!) {\n    users(limit: $limit, offset: $offset) {\n      id name email role isActive createdAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query StoreStaff($storeId: ID!, $limit: Int!, $offset: Int!) {\n    storeStaff(storeId: $storeId, limit: $limit, offset: $offset) {\n      id name email role isActive\n    }\n  }\n"): (typeof documents)["\n  query StoreStaff($storeId: ID!, $limit: Int!, $offset: Int!) {\n    storeStaff(storeId: $storeId, limit: $limit, offset: $offset) {\n      id name email role isActive\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AssignStoreStaffByEmail($email: String!, $storeId: ID!, $role: UserRole!) {\n    assignStoreStaffByEmail(email: $email, storeId: $storeId, role: $role) {\n      userId role permissions degraded stores { id name }\n    }\n  }\n"): (typeof documents)["\n  mutation AssignStoreStaffByEmail($email: String!, $storeId: ID!, $role: UserRole!) {\n    assignStoreStaffByEmail(email: $email, storeId: $storeId, role: $role) {\n      userId role permissions degraded stores { id name }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AssignStoreStaffRole($userId: ID!, $storeId: ID!, $role: UserRole!) {\n    assignStoreStaffRole(userId: $userId, storeId: $storeId, role: $role) {\n      userId role permissions degraded stores { id name }\n    }\n  }\n"): (typeof documents)["\n  mutation AssignStoreStaffRole($userId: ID!, $storeId: ID!, $role: UserRole!) {\n    assignStoreStaffRole(userId: $userId, storeId: $storeId, role: $role) {\n      userId role permissions degraded stores { id name }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RemoveStoreStaff($userId: ID!, $storeId: ID!) {\n    removeStoreStaff(userId: $userId, storeId: $storeId) {\n      userId role permissions degraded stores { id name }\n    }\n  }\n"): (typeof documents)["\n  mutation RemoveStoreStaff($userId: ID!, $storeId: ID!) {\n    removeStoreStaff(userId: $userId, storeId: $storeId) {\n      userId role permissions degraded stores { id name }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminUserAccess($userId: ID!) {\n    userAccess(userId: $userId) {\n      userId role permissions degraded\n      stores { id name isActive address { street city } }\n    }\n  }\n"): (typeof documents)["\n  query AdminUserAccess($userId: ID!) {\n    userAccess(userId: $userId) {\n      userId role permissions degraded\n      stores { id name isActive address { street city } }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminRoles {\n    roles { name description inherits permissions effectivePermissions userCount }\n  }\n"): (typeof documents)["\n  query AdminRoles {\n    roles { name description inherits permissions effectivePermissions userCount }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AssignUserRole($userId: ID!, $role: UserRole!) {\n    assignRole(userId: $userId, role: $role) {\n      userId role permissions degraded stores { id name isActive address { street city } }\n    }\n  }\n"): (typeof documents)["\n  mutation AssignUserRole($userId: ID!, $role: UserRole!) {\n    assignRole(userId: $userId, role: $role) {\n      userId role permissions degraded stores { id name isActive address { street city } }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetUserActive($userId: ID!, $active: Boolean!) {\n    setUserActive(userId: $userId, active: $active) {\n      id name email role isActive createdAt\n    }\n  }\n"): (typeof documents)["\n  mutation SetUserActive($userId: ID!, $active: Boolean!) {\n    setUserActive(userId: $userId, active: $active) {\n      id name email role isActive createdAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AssignUserToStore($userId: ID!, $storeId: ID!) {\n    assignUserToStore(userId: $userId, storeId: $storeId) {\n      userId role permissions degraded stores { id name isActive address { street city } }\n    }\n  }\n"): (typeof documents)["\n  mutation AssignUserToStore($userId: ID!, $storeId: ID!) {\n    assignUserToStore(userId: $userId, storeId: $storeId) {\n      userId role permissions degraded stores { id name isActive address { street city } }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RemoveUserFromStore($userId: ID!, $storeId: ID!) {\n    removeUserFromStore(userId: $userId, storeId: $storeId) {\n      userId role permissions degraded stores { id name isActive address { street city } }\n    }\n  }\n"): (typeof documents)["\n  mutation RemoveUserFromStore($userId: ID!, $storeId: ID!) {\n    removeUserFromStore(userId: $userId, storeId: $storeId) {\n      userId role permissions degraded stores { id name isActive address { street city } }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query BranchOrders($storeId: ID, $status: OrderStatus, $limit: Int, $offset: Int) {\n    orders(storeId: $storeId, status: $status, limit: $limit, offset: $offset) {\n      id\n      number\n      status\n      mode\n      createdAt\n      total\n      paymentMethod\n      paymentStatus\n      user {\n        id\n        name\n      }\n      store {\n        id\n        name\n      }\n      items {\n        quantity\n      }\n    }\n  }\n"): (typeof documents)["\n  query BranchOrders($storeId: ID, $status: OrderStatus, $limit: Int, $offset: Int) {\n    orders(storeId: $storeId, status: $status, limit: $limit, offset: $offset) {\n      id\n      number\n      status\n      mode\n      createdAt\n      total\n      paymentMethod\n      paymentStatus\n      user {\n        id\n        name\n      }\n      store {\n        id\n        name\n      }\n      items {\n        quantity\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query BranchOrder($id: ID!) {\n    order(id: $id) {\n      id\n      number\n      status\n      mode\n      createdAt\n      updatedAt\n      subtotal\n      discountTotal\n      deliveryFee\n      total\n      notes\n      paymentMethod\n      paymentStatus\n      user {\n        id\n        name\n      email\n      }\n      store {\n        id\n        name\n      }\n      deliveryAddress {\n        street\n        city\n        state\n        zipCode\n      }\n      items {\n        type\n        name\n        unit\n        quantity\n        unitPrice\n        discountPercent\n        lineDiscount\n        lineTotal\n        contents {\n          quantity\n          product {\n            id\n            name\n            unit\n          }\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query BranchOrder($id: ID!) {\n    order(id: $id) {\n      id\n      number\n      status\n      mode\n      createdAt\n      updatedAt\n      subtotal\n      discountTotal\n      deliveryFee\n      total\n      notes\n      paymentMethod\n      paymentStatus\n      user {\n        id\n        name\n      email\n      }\n      store {\n        id\n        name\n      }\n      deliveryAddress {\n        street\n        city\n        state\n        zipCode\n      }\n      items {\n        type\n        name\n        unit\n        quantity\n        unitPrice\n        discountPercent\n        lineDiscount\n        lineTotal\n        contents {\n          quantity\n          product {\n            id\n            name\n            unit\n          }\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ShopperOrders($userId: ID!, $limit: Int, $offset: Int) {\n    orders(userId: $userId, limit: $limit, offset: $offset) {\n      id\n      number\n      status\n      mode\n      createdAt\n      total\n      paymentMethod\n      paymentStatus\n      store { id name }\n      items { quantity }\n    }\n  }\n"): (typeof documents)["\n  query ShopperOrders($userId: ID!, $limit: Int, $offset: Int) {\n    orders(userId: $userId, limit: $limit, offset: $offset) {\n      id\n      number\n      status\n      mode\n      createdAt\n      total\n      paymentMethod\n      paymentStatus\n      store { id name }\n      items { quantity }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ShopperOrder($id: ID!) {\n    order(id: $id) {\n      id\n      number\n      status\n      mode\n      createdAt\n      subtotal\n      deliveryFee\n      total\n      paymentMethod\n      paymentStatus\n      paymentExpiresAt\n      checkoutUrl\n      store { id name }\n      items { name quantity unit unitPrice lineTotal }\n    }\n  }\n"): (typeof documents)["\n  query ShopperOrder($id: ID!) {\n    order(id: $id) {\n      id\n      number\n      status\n      mode\n      createdAt\n      subtotal\n      deliveryFee\n      total\n      paymentMethod\n      paymentStatus\n      paymentExpiresAt\n      checkoutUrl\n      store { id name }\n      items { name quantity unit unitPrice lineTotal }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateOrderStatus($id: ID!, $status: OrderStatus!) {\n    updateOrderStatus(id: $id, status: $status) {\n      id\n      status\n      updatedAt\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateOrderStatus($id: ID!, $status: OrderStatus!) {\n    updateOrderStatus(id: $id, status: $status) {\n      id\n      status\n      updatedAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CancelOrder($id: ID!) {\n    cancelOrder(id: $id) {\n      id\n      status\n      updatedAt\n    }\n  }\n"): (typeof documents)["\n  mutation CancelOrder($id: ID!) {\n    cancelOrder(id: $id) {\n      id\n      status\n      updatedAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query InventoryStore($storeId: ID!) {\n    store(id: $storeId) {\n      id\n      categories {\n        id\n        name\n      }\n      packages(activeOnly: false) {\n        id\n        name\n        isActive\n        availableStock\n        items {\n          quantity\n          product {\n            id\n            name\n            stock\n            unit\n            isActive\n          }\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query InventoryStore($storeId: ID!) {\n    store(id: $storeId) {\n      id\n      categories {\n        id\n        name\n      }\n      packages(activeOnly: false) {\n        id\n        name\n        isActive\n        availableStock\n        items {\n          quantity\n          product {\n            id\n            name\n            stock\n            unit\n            isActive\n          }\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query InventoryProducts($storeId: ID!, $categoryId: ID, $search: String, $limit: Int, $offset: Int) {\n    store(id: $storeId) {\n      id\n      products(categoryId: $categoryId, search: $search, activeOnly: false, limit: $limit, offset: $offset) {\n        id\n        name\n        price\n        unit\n        stock\n        isActive\n        category {\n          id\n          name\n        }\n      }\n    }\n  }\n"): (typeof documents)["\n  query InventoryProducts($storeId: ID!, $categoryId: ID, $search: String, $limit: Int, $offset: Int) {\n    store(id: $storeId) {\n      id\n      products(categoryId: $categoryId, search: $search, activeOnly: false, limit: $limit, offset: $offset) {\n        id\n        name\n        price\n        unit\n        stock\n        isActive\n        category {\n          id\n          name\n        }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetProductStock($id: ID!, $stock: Int!) {\n    setProductStock(id: $id, stock: $stock) {\n      id\n      stock\n    }\n  }\n"): (typeof documents)["\n  mutation SetProductStock($id: ID!, $stock: Int!) {\n    setProductStock(id: $id, stock: $stock) {\n      id\n      stock\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ShopperLists($userId: ID!) {\n    shoppingLists(userId: $userId) {\n      id name items {\n        quantity\n        product { id name store { id name isActive } }\n        package { id name store { id name isActive } }\n      }\n    }\n  }\n"): (typeof documents)["\n  query ShopperLists($userId: ID!) {\n    shoppingLists(userId: $userId) {\n      id name items {\n        quantity\n        product { id name store { id name isActive } }\n        package { id name store { id name isActive } }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateShopperList($input: ShoppingListInput!) {\n    createShoppingList(input: $input) {\n      id name items { quantity product { id name } package { id name } }\n    }\n  }\n"): (typeof documents)["\n  mutation CreateShopperList($input: ShoppingListInput!) {\n    createShoppingList(input: $input) {\n      id name items { quantity product { id name } package { id name } }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AddShopperListProduct($listId: ID!, $productId: ID!, $quantity: Int!) {\n    addItemToShoppingList(listId: $listId, productId: $productId, quantity: $quantity) {\n      id name items { quantity product { id name } package { id name } }\n    }\n  }\n"): (typeof documents)["\n  mutation AddShopperListProduct($listId: ID!, $productId: ID!, $quantity: Int!) {\n    addItemToShoppingList(listId: $listId, productId: $productId, quantity: $quantity) {\n      id name items { quantity product { id name } package { id name } }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RemoveShopperListProduct($listId: ID!, $productId: ID!) {\n    removeItemFromShoppingList(listId: $listId, productId: $productId) {\n      id name items { quantity product { id name } package { id name } }\n    }\n  }\n"): (typeof documents)["\n  mutation RemoveShopperListProduct($listId: ID!, $productId: ID!) {\n    removeItemFromShoppingList(listId: $listId, productId: $productId) {\n      id name items { quantity product { id name } package { id name } }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation DeleteShopperList($id: ID!) {\n    deleteShoppingList(id: $id)\n  }\n"): (typeof documents)["\n  mutation DeleteShopperList($id: ID!) {\n    deleteShoppingList(id: $id)\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query ShopperAddresses {\n    me {\n      id\n      addresses { id label street city state zipCode isDefault }\n      defaultAddress { id label street city state zipCode isDefault }\n    }\n  }\n"): (typeof documents)["\n  query ShopperAddresses {\n    me {\n      id\n      addresses { id label street city state zipCode isDefault }\n      defaultAddress { id label street city state zipCode isDefault }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AddSavedAddress($userId: ID!, $address: AddressInput!) {\n    addUserAddress(userId: $userId, address: $address) {\n      id addresses { id label street city state zipCode isDefault }\n    }\n  }\n"): (typeof documents)["\n  mutation AddSavedAddress($userId: ID!, $address: AddressInput!) {\n    addUserAddress(userId: $userId, address: $address) {\n      id addresses { id label street city state zipCode isDefault }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation UpdateSavedAddress($userId: ID!, $addressId: ID!, $address: AddressInput!) {\n    updateUserAddress(userId: $userId, addressId: $addressId, address: $address) {\n      id addresses { id label street city state zipCode isDefault }\n    }\n  }\n"): (typeof documents)["\n  mutation UpdateSavedAddress($userId: ID!, $addressId: ID!, $address: AddressInput!) {\n    updateUserAddress(userId: $userId, addressId: $addressId, address: $address) {\n      id addresses { id label street city state zipCode isDefault }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SetDefaultSavedAddress($userId: ID!, $addressId: ID!) {\n    setDefaultAddress(userId: $userId, addressId: $addressId) {\n      id addresses { id label street city state zipCode isDefault }\n    }\n  }\n"): (typeof documents)["\n  mutation SetDefaultSavedAddress($userId: ID!, $addressId: ID!) {\n    setDefaultAddress(userId: $userId, addressId: $addressId) {\n      id addresses { id label street city state zipCode isDefault }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RemoveSavedAddress($userId: ID!, $addressId: ID!) {\n    removeUserAddress(userId: $userId, addressId: $addressId) {\n      id addresses { id label street city state zipCode isDefault }\n    }\n  }\n"): (typeof documents)["\n  mutation RemoveSavedAddress($userId: ID!, $addressId: ID!) {\n    removeUserAddress(userId: $userId, addressId: $addressId) {\n      id addresses { id label street city state zipCode isDefault }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminAuditSummary($day: String) {\n    auditSummary(day: $day) { category type total failures }\n  }\n"): (typeof documents)["\n  query AdminAuditSummary($day: String) {\n    auditSummary(day: $day) { category type total failures }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminAuditEvents($category: AuditCategory!, $day: String, $limit: Int) {\n    auditEvents(category: $category, day: $day, limit: $limit) {\n      id type category actorId actorRole targetType targetId success reason occurredAt\n    }\n  }\n"): (typeof documents)["\n  query AdminAuditEvents($category: AuditCategory!, $day: String, $limit: Int) {\n    auditEvents(category: $category, day: $day, limit: $limit) {\n      id type category actorId actorRole targetType targetId success reason occurredAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminAuditByActor($actorId: ID!, $limit: Int) {\n    auditByActor(actorId: $actorId, limit: $limit) {\n      id type category actorId actorRole targetType targetId success reason occurredAt\n    }\n  }\n"): (typeof documents)["\n  query AdminAuditByActor($actorId: ID!, $limit: Int) {\n    auditByActor(actorId: $actorId, limit: $limit) {\n      id type category actorId actorRole targetType targetId success reason occurredAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query AdminAuditByTarget($targetType: String!, $targetId: ID!, $limit: Int) {\n    auditByTarget(targetType: $targetType, targetId: $targetId, limit: $limit) {\n      id type category actorId actorRole targetType targetId success reason occurredAt\n    }\n  }\n"): (typeof documents)["\n  query AdminAuditByTarget($targetType: String!, $targetId: ID!, $limit: Int) {\n    auditByTarget(targetType: $targetType, targetId: $targetId, limit: $limit) {\n      id type category actorId actorRole targetType targetId success reason occurredAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query DeliveryMapOrders($storeId: ID) {\n    orders(storeId: $storeId, status: IN_DELIVERY, limit: 100, offset: 0) {\n      id number mode status\n      store { id name }\n      driver { id name }\n      driverLocation { lat lng updatedAt ageSeconds }\n    }\n  }\n"): (typeof documents)["\n  query DeliveryMapOrders($storeId: ID) {\n    orders(storeId: $storeId, status: IN_DELIVERY, limit: 100, offset: 0) {\n      id number mode status\n      store { id name }\n      driver { id name }\n      driverLocation { lat lng updatedAt ageSeconds }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query StoreInvitation($token: String!) {\n    storeInvitation(token: $token) {\n      kind\n      role\n      email\n      name\n      tradeName\n      stores { id name }\n      accountExists\n      privacyNoticeRequired\n      privacyNoticeVersion\n      expiresAt\n    }\n  }\n"): (typeof documents)["\n  query StoreInvitation($token: String!) {\n    storeInvitation(token: $token) {\n      kind\n      role\n      email\n      name\n      tradeName\n      stores { id name }\n      accountExists\n      privacyNoticeRequired\n      privacyNoticeVersion\n      expiresAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AcceptStoreInvitation($input: AcceptStoreInvitationInput!) {\n    acceptStoreInvitation(input: $input) {\n      token\n      expiresIn\n      refreshToken\n      user { id name email role }\n      access { userId role permissions stores { id name } degraded }\n      menu {\n        id title order path\n        children { id title order path children { id title order path } }\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation AcceptStoreInvitation($input: AcceptStoreInvitationInput!) {\n    acceptStoreInvitation(input: $input) {\n      token\n      expiresIn\n      refreshToken\n      user { id name email role }\n      access { userId role permissions stores { id name } degraded }\n      menu {\n        id title order path\n        children { id title order path children { id title order path } }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation AcceptStoreInvitationForAccount($token: String!, $privacyNotice: LegalConsentInput) {\n    acceptStoreInvitationForAccount(token: $token, privacyNotice: $privacyNotice) {\n      token\n      expiresIn\n      refreshToken\n      user { id name email role }\n      access { userId role permissions stores { id name } degraded }\n      menu {\n        id title order path\n        children { id title order path children { id title order path } }\n      }\n    }\n  }\n"): (typeof documents)["\n  mutation AcceptStoreInvitationForAccount($token: String!, $privacyNotice: LegalConsentInput) {\n    acceptStoreInvitationForAccount(token: $token, privacyNotice: $privacyNotice) {\n      token\n      expiresIn\n      refreshToken\n      user { id name email role }\n      access { userId role permissions stores { id name } degraded }\n      menu {\n        id title order path\n        children { id title order path children { id title order path } }\n      }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query StoreInvitations($storeId: ID!) {\n    storeInvitations(storeId: $storeId) {\n      id kind role email name status expired expiresAt emailStatus\n    }\n  }\n"): (typeof documents)["\n  query StoreInvitations($storeId: ID!) {\n    storeInvitations(storeId: $storeId) {\n      id kind role email name status expired expiresAt emailStatus\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ReissueStoreInvitation($id: ID!) {\n    reissueStoreInvitation(id: $id) { id status expired expiresAt emailStatus }\n  }\n"): (typeof documents)["\n  mutation ReissueStoreInvitation($id: ID!) {\n    reissueStoreInvitation(id: $id) { id status expired expiresAt emailStatus }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query StorePaymentAccount($storeId: ID!) {\n    storePaymentAccount(storeId: $storeId) {\n      storeId connected transfersStatus payoutsStatus requirementsDue cardPaymentsEnabled syncedAt\n    }\n  }\n"): (typeof documents)["\n  query StorePaymentAccount($storeId: ID!) {\n    storePaymentAccount(storeId: $storeId) {\n      storeId connected transfersStatus payoutsStatus requirementsDue cardPaymentsEnabled syncedAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateStorePaymentOnboardingSession($storeId: ID!) {\n    createStorePaymentOnboardingSession(storeId: $storeId) { clientSecret publishableKey expiresAt }\n  }\n"): (typeof documents)["\n  mutation CreateStorePaymentOnboardingSession($storeId: ID!) {\n    createStorePaymentOnboardingSession(storeId: $storeId) { clientSecret publishableKey expiresAt }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation CreateStorePaymentDashboardLink($storeId: ID!) {\n    createStorePaymentDashboardLink(storeId: $storeId) { url expiresAt }\n  }\n"): (typeof documents)["\n  mutation CreateStorePaymentDashboardLink($storeId: ID!) {\n    createStorePaymentDashboardLink(storeId: $storeId) { url expiresAt }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RefreshStorePaymentAccount($storeId: ID!) {\n    refreshStorePaymentAccount(storeId: $storeId) {\n      storeId connected transfersStatus payoutsStatus requirementsDue cardPaymentsEnabled syncedAt\n    }\n  }\n"): (typeof documents)["\n  mutation RefreshStorePaymentAccount($storeId: ID!) {\n    refreshStorePaymentAccount(storeId: $storeId) {\n      storeId connected transfersStatus payoutsStatus requirementsDue cardPaymentsEnabled syncedAt\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  fragment StoreApplicationView on StoreApplication {\n    id\n    status\n    applicantEmail\n    editable\n    statusHistory { status at reason }\n    company {\n      personType legalName tradeName rfc taxRegime invoiceEmail scianCode website socialLinks\n      fiscalAddress { street exteriorNumber interiorNumber neighborhood municipality state postalCode }\n      incorporationDeed { deedNumber notaryName notaryNumber date mercantileFolio }\n    }\n    legalRepresentative {\n      firstName lastName secondLastName curp birthDate position email mobilePhone\n      idDocument { type numberMasked }\n      powerOfAttorney { deedNumber notaryName date }\n    }\n    branches {\n      name phone pickupEnabled deliveryEnabled deliveryFee freeDeliveryThreshold\n      address { street exteriorNumber interiorNumber neighborhood municipality state postalCode lat lng }\n      weeklySchedule { dayOfWeek open close }\n      sanitaryPermit { type number }\n    }\n    bank { bankName clabeMasked accountHolder resolvedBank { code name } }\n    employees { name email phone role branchIndexes vehicleType driverLicenseNumber }\n    consents { kind currentVersion acceptedVersion upToDate }\n    documents { kind branchIndex status required contentType bytes issuedOn uploadedAt }\n    warnings { code field }\n    submittedAt\n  }\n"): (typeof documents)["\n  fragment StoreApplicationView on StoreApplication {\n    id\n    status\n    applicantEmail\n    editable\n    statusHistory { status at reason }\n    company {\n      personType legalName tradeName rfc taxRegime invoiceEmail scianCode website socialLinks\n      fiscalAddress { street exteriorNumber interiorNumber neighborhood municipality state postalCode }\n      incorporationDeed { deedNumber notaryName notaryNumber date mercantileFolio }\n    }\n    legalRepresentative {\n      firstName lastName secondLastName curp birthDate position email mobilePhone\n      idDocument { type numberMasked }\n      powerOfAttorney { deedNumber notaryName date }\n    }\n    branches {\n      name phone pickupEnabled deliveryEnabled deliveryFee freeDeliveryThreshold\n      address { street exteriorNumber interiorNumber neighborhood municipality state postalCode lat lng }\n      weeklySchedule { dayOfWeek open close }\n      sanitaryPermit { type number }\n    }\n    bank { bankName clabeMasked accountHolder resolvedBank { code name } }\n    employees { name email phone role branchIndexes vehicleType driverLicenseNumber }\n    consents { kind currentVersion acceptedVersion upToDate }\n    documents { kind branchIndex status required contentType bytes issuedOn uploadedAt }\n    warnings { code field }\n    submittedAt\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation StartStoreApplication($email: String!) {\n    startStoreApplication(email: $email) { accepted }\n  }\n"): (typeof documents)["\n  mutation StartStoreApplication($email: String!) {\n    startStoreApplication(email: $email) { accepted }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation VerifyStoreApplicationEmail($email: String!, $code: String!) {\n    verifyStoreApplicationEmail(email: $email, code: $code) { token expiresAt }\n  }\n"): (typeof documents)["\n  mutation VerifyStoreApplicationEmail($email: String!, $code: String!) {\n    verifyStoreApplicationEmail(email: $email, code: $code) { token expiresAt }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SaveStoreApplicationDraft($token: String!, $input: StoreApplicationInput!) {\n    saveStoreApplicationDraft(token: $token, input: $input) { ...StoreApplicationView }\n  }\n"): (typeof documents)["\n  mutation SaveStoreApplicationDraft($token: String!, $input: StoreApplicationInput!) {\n    saveStoreApplicationDraft(token: $token, input: $input) { ...StoreApplicationView }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation SubmitStoreApplication($token: String!) {\n    submitStoreApplication(token: $token) { ...StoreApplicationView }\n  }\n"): (typeof documents)["\n  mutation SubmitStoreApplication($token: String!) {\n    submitStoreApplication(token: $token) { ...StoreApplicationView }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  query StoreApplicationStatus($token: String!) {\n    storeApplicationStatus(token: $token) { ...StoreApplicationView }\n  }\n"): (typeof documents)["\n  query StoreApplicationStatus($token: String!) {\n    storeApplicationStatus(token: $token) { ...StoreApplicationView }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RequestStoreApplicationUpload($token: String!, $kind: StoreApplicationDocumentKind!, $branchIndex: Int, $contentType: String!, $size: Int!, $issuedOn: String) {\n    requestStoreApplicationUpload(token: $token, kind: $kind, branchIndex: $branchIndex, contentType: $contentType, size: $size, issuedOn: $issuedOn) {\n      uploadId uploadUrl expiresAt maxBytes\n      fields { name value }\n    }\n  }\n"): (typeof documents)["\n  mutation RequestStoreApplicationUpload($token: String!, $kind: StoreApplicationDocumentKind!, $branchIndex: Int, $contentType: String!, $size: Int!, $issuedOn: String) {\n    requestStoreApplicationUpload(token: $token, kind: $kind, branchIndex: $branchIndex, contentType: $contentType, size: $size, issuedOn: $issuedOn) {\n      uploadId uploadUrl expiresAt maxBytes\n      fields { name value }\n    }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation ConfirmStoreApplicationUpload($token: String!, $uploadId: ID!) {\n    confirmStoreApplicationUpload(token: $token, uploadId: $uploadId) { ...StoreApplicationView }\n  }\n"): (typeof documents)["\n  mutation ConfirmStoreApplicationUpload($token: String!, $uploadId: ID!) {\n    confirmStoreApplicationUpload(token: $token, uploadId: $uploadId) { ...StoreApplicationView }\n  }\n"];
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(source: "\n  mutation RemoveStoreApplicationDocument($token: String!, $kind: StoreApplicationDocumentKind!, $branchIndex: Int) {\n    removeStoreApplicationDocument(token: $token, kind: $kind, branchIndex: $branchIndex) { ...StoreApplicationView }\n  }\n"): (typeof documents)["\n  mutation RemoveStoreApplicationDocument($token: String!, $kind: StoreApplicationDocumentKind!, $branchIndex: Int) {\n    removeStoreApplicationDocument(token: $token, kind: $kind, branchIndex: $branchIndex) { ...StoreApplicationView }\n  }\n"];

export function graphql(source: string) {
  return (documents as any)[source] ?? {};
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> = TDocumentNode extends DocumentNode<  infer TType,  any>  ? TType  : never;