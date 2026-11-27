import { useLocation, useNavigate } from 'react-router'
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
  const location = useLocation()
  const params = new URLSearchParams(location.search)
  const search = params.get('q') ?? ''
  const category = params.get('category') ?? ''
  const storeId = params.get('store') ?? ''
  const rawPage = Number(params.get('page'))
  const page = Number.isInteger(rawPage) && rawPage > 0 && rawPage < 80000000 ? rawPage : 1

  function setFilters(changes: Record<string, string>, hash = location.hash) {
    const next = new URLSearchParams(params)
    if (!('page' in changes)) next.delete('page')
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    void navigate({ pathname: '/', search: next.toString(), hash }, { replace: true, preventScrollReset: true })
  }
  function openResults() {
    setFilters({ page: String(page) }, '#catalogo')
    document.getElementById('catalogo')?.scrollIntoView?.()
  }
  const loginPath = '/login?next=' + encodeURIComponent('/' + location.search + '#catalogo')
  const setSearch = (q: string) => setFilters({ q })

  return (
    <div className="min-h-screen bg-(--pickaroo-page)">
      <Navbar onSubmitSearch={openResults} loginPath={loginPath} signedIn={signedIn} cartCount={signedIn ? state.cart?.itemCount : 0} search={search} onSearchChange={setSearch} />
      <main id="home"><Storefront busy={restoring || state.busy} onAdd={id => signedIn ? void state.add(id) : void navigate(loginPath)} page={page} category={category} storeId={storeId} onFilter={setFilters} onSubmitSearch={openResults} search={search} onSearchChange={setSearch} />{signedIn && <CartPanel state={state} />}</main>
      <Footer />
    </div>
  )
}

export default StorefrontPage
