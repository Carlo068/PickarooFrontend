import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { CartPanel } from '../cart/CartPanel'
import { storeSearch } from '../cart/cartPath'
import { useShopperCart } from '../cart/useShopperCart'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import { useDocumentTitle } from '../i18n/useDocumentTitle'

/** The cart and its checkout (`/carrito`), behind RequireShopperAuth. */
function CartPage() {
  useDocumentTitle('meta.cartTitle')
  const userId = useAuth().user?.id ?? ''
  return <Cart key={userId} userId={userId} />
}

function Cart({ userId }: { userId: string }) {
  const state = useShopperCart(true, userId)
  const [search, setSearch] = useState('')
  const location = useLocation()
  const navigate = useNavigate()

  // The router keeps the scroll of the page the shopper comes from.
  useEffect(() => { document.documentElement.scrollTop = 0 }, [])

  function openResults() {
    const params = new URLSearchParams(storeSearch(location.search))
    if (search.trim()) params.set('q', search.trim())
    void navigate({ pathname: '/', search: params.toString(), hash: '#catalogo' })
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-text">
      <Navbar onSubmitSearch={openResults} loginPath="/login" signedIn cartCount={state.cart?.itemCount} search={search} onSearchChange={setSearch} />
      <main className="flex-1 bg-canvas-softer"><CartPanel state={state} /></main>
      <Footer />
    </div>
  )
}

export default CartPage
