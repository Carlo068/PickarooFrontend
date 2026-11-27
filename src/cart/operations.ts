import { graphql } from '../gql'

export const CartDetails = graphql(`
  fragment ShopperCartDetails on Cart {
    itemCount
    items { available quantity product { id name } package { id name } }
    unavailable { productId packageId name quantity }
    quote { total }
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
