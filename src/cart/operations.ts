import { graphql } from '../gql'

export const CartDetails = graphql(`
  fragment ShopperCartDetails on Cart {
    store { id name deliveryFee freeDeliveryThreshold acceptsCardPayments }
    itemCount
    items { available quantity product { id name imageUrl } package { id name imageUrl } }
    unavailable { productId packageId name quantity reason availableQuantity }
    quoteError
    quote { total subtotal deliveryFee mode quoteId }
  }
`)

export const ReadCart = graphql(`
  query ShopperCart($mode: OrderMode) {
    cart(mode: $mode) { ...ShopperCartDetails }
  }
`)

export const ReviewCart = graphql(`
  query ReviewShopperCart($mode: OrderMode) {
    cart(mode: $mode) {
      quoteError
      unavailable { productId packageId name quantity reason availableQuantity }
      quote { quoteId }
    }
  }
`)

export const AddProduct = graphql(`
  mutation AddCartProduct($productId: ID!) {
    addToCart(productId: $productId) { ...ShopperCartDetails }
  }
`)

export const AddShoppingList = graphql(`
  mutation AddShoppingListToCart($listId: ID!, $storeId: ID!) {
    addShoppingListToCart(listId: $listId, storeId: $storeId) { ...ShopperCartDetails }
  }
`)

export const ChangeQuantity = graphql(`
  mutation ChangeCartQuantity($productId: ID, $packageId: ID, $quantity: Int!) {
    setCartItemQuantity(productId: $productId, packageId: $packageId, quantity: $quantity) { ...ShopperCartDetails }
  }
`)

export const RemoveLine = graphql(`
  mutation RemoveCartLine($productId: ID, $packageId: ID) {
    removeFromCart(productId: $productId, packageId: $packageId) { ...ShopperCartDetails }
  }
`)

export const ClearCart = graphql(`
  mutation StartNewStoreCart {
    clearCart
  }
`)

export const CheckoutCart = graphql(`
  mutation SubmitShopperCheckout($input: CheckoutCartInput!) {
    checkoutCart(input: $input) {
      id number mode status total deliveryFee paymentMethod paymentStatus checkoutUrl
    }
  }
`)
