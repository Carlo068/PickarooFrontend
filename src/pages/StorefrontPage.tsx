import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { CartPanel } from '../cart/CartPanel'
import { useShopperCart } from '../cart/useShopperCart'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import Storefront from '../components/Storefront'

function StorefrontPage() {
  const auth = useAuth()
  return <Shop key={auth.user?.id ?? 'guest'} signedIn={auth.status === 'signedIn'} restoring={auth.status === 'loading'} />
}

function Shop({ signedIn, restoring }: { signedIn: boolean; restoring: boolean }) {
  const navigate = useNavigate()
  const state = useShopperCart(signedIn)
  const [search, setSearch] = useState('')

  return (
    <div className="min-h-screen bg-(--pickaroo-page)">
      <Navbar signedIn={signedIn} cartCount={signedIn ? state.cart?.itemCount : 0} search={search} onSearchChange={setSearch} />
      <main id="home"><Storefront busy={restoring || state.busy} onAdd={id => signedIn ? void state.add(id) : void navigate('/login?next=%2F%23catalogo')} search={search} onSearchChange={setSearch} />{signedIn && <CartPanel state={state} />}</main>
      <Footer />
    </div>
  )
}

export default StorefrontPage
