import { graphql } from '../gql'

export const CartDetails = graphql(`
  fragment ShopperCartDetails on Cart {
    store { id name }
    itemCount
    items { available quantity product { id name } package { id name } }
    unavailable { productId packageId name quantity reason availableQuantity }
    quoteError
    quote { total quoteId }
  }
`)

export const ReadCart = graphql(`
  query ShopperCart {
    cart { ...ShopperCartDetails }
  }
`)

export const AddProduct = graphql(`
  mutation AddCartProduct($productId: ID!) {
    addToCart(productId: $productId) { ...ShopperCartDetails }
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
