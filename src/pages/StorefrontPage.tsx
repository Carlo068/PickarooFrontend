import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { CartPanel } from '../cart/CartPanel'
import { useShopperCart } from '../cart/useShopperCart'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import Storefront from '../components/Storefront'
import { useFavorites } from '../catalog/useFavorites'
import { ShopperLists } from '../catalog/ShopperLists'
import { useQuery } from '@apollo/client/react'
import { ProductsQuery } from '../graphql/operations'

function StorefrontPage() {
  const auth = useAuth()
  return <Shop key={auth.user?.id ?? 'guest'} signedIn={auth.status === 'signedIn'} restoring={auth.status === 'loading'} />
}

function Shop({ signedIn, restoring }: { signedIn: boolean; restoring: boolean }) {
  const { t } = useTranslation()
  const auth = useAuth()
  const { favorites, toggle } = useFavorites(auth.user?.id)
  const productsQuery = useQuery(ProductsQuery, { skip: !signedIn, variables: { storeId: null, categoryId: null, search: null, offset: 0, limit: 100 } })
  const allProducts = productsQuery.data?.products ?? []
  const [otherStore, setOtherStore] = useState<{ id: string; name: string }>()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (otherStore && dialog.current) {
      if (dialog.current.showModal) dialog.current.showModal()
      else dialog.current.setAttribute('open', '')
    }
  }, [otherStore])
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
    void navigate({ pathname: '/', search: next.toString(), hash }, { replace: Object.keys(changes).length === 1 && 'q' in changes, preventScrollReset: true })
  }
  function openResults() {
    setFilters({ page: String(page) }, '#catalogo')
    document.getElementById('catalogo')?.scrollIntoView?.()
  }
  const loginPath = '/login?next=' + encodeURIComponent('/' + location.search + '#catalogo')
  async function addProduct(id: string, store: { id: string; name: string }) {
    if (!signedIn) return void navigate(loginPath)
    if (state.cart?.store && state.cart.store.id !== store.id) {
      setOtherStore(store)
      return
    }
    if (await state.add(id)) setOtherStore(store)
  }

  const setSearch = (q: string) => setFilters({ q })

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <Navbar onSubmitSearch={openResults} loginPath={loginPath} signedIn={signedIn} cartCount={signedIn ? state.cart?.itemCount : 0} search={search} onSearchChange={setSearch} />
      <main id="home"><Storefront user={auth.user ?? undefined} favoriteIds={favorites} onFavorite={id => signedIn ? toggle(id) : void navigate(loginPath)} productsForLists={allProducts} busy={restoring || state.busy} onAdd={addProduct} page={page} category={category} storeId={storeId} onFilter={setFilters} onSubmitSearch={openResults} search={search} onSearchChange={setSearch} />{signedIn && <><CartPanel state={state} />{auth.user && <ShopperLists user={auth.user} products={allProducts} cartStoreId={state.cart?.store?.id ?? undefined} cartStoreName={state.cart?.store?.name ?? undefined} cartBusy={state.busy} onAddShoppingList={state.addShoppingList} />}</>}</main>
      {otherStore && <dialog ref={dialog} onCancel={() => setOtherStore(undefined)} aria-labelledby="switch-store-heading" className="fixed inset-0 z-[1100] m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border-0 bg-white p-6 text-black shadow-l2 backdrop:bg-black/50">
        <h2 id="switch-store-heading" className="text-title-small font-bold">{t('cart.switchStore', { name: otherStore.name })}</h2>
        <p className="mt-2 text-[#5e5e5e]">{t('cart.switchWarning', { name: state.cart?.store?.name })}</p>
        {state.error && <p role="alert" className="notice notice-negative mt-3">{t('cart.switchFailed')}</p>}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button className="btn-secondary" disabled={state.busy} onClick={() => {
            setFilters({ store: state.cart?.store?.id ?? '', category: '', q: '' }, '#catalogo')
            setOtherStore(undefined)
          }}>{t('cart.return')}</button>
          <button className="btn-primary" disabled={state.busy} onClick={async () => {
            if (await state.startNew()) {
              setFilters({ store: otherStore.id, category: '', q: '' }, '#catalogo')
              setOtherStore(undefined)
            }
          }}>{t('cart.confirmNew')}</button>
        </div>
      </dialog>}
      <Footer />
    </div>
  )
}

export default StorefrontPage
