import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { cartPath } from '../cart/cartPath'
import { SwitchStoreDialog } from '../cart/SwitchStoreDialog'
import { useShopperCart } from '../cart/useShopperCart'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import { StoreIcon } from '../components/StoreIcon'
import Storefront from '../components/Storefront'
import { Tooltip } from '../components/Tooltip'
import { useFavorites } from '../catalog/useFavorites'
import { ShopperLists } from '../catalog/ShopperLists'
import { useQuery } from '@apollo/client/react'
import { errorMessage } from '../graphql/errors'
import { ProductsQuery } from '../graphql/operations'

function StorefrontPage() {
  const auth = useAuth()
  const location = useLocation()
  // The cart used to be a section of this page: old links keep working.
  if (location.hash === '#carrito') return <Navigate to={cartPath(location.search)} replace />
  return <Shop key={auth.user?.id ?? 'guest'} signedIn={auth.status === 'signedIn'} restoring={auth.status === 'loading'} />
}

function Shop({ signedIn, restoring }: { signedIn: boolean; restoring: boolean }) {
  const { t } = useTranslation()
  const auth = useAuth()
  const { favorites, toggle } = useFavorites(auth.user?.id)
  const productsQuery = useQuery(ProductsQuery, { skip: !signedIn, variables: { storeId: null, categoryId: null, search: null, offset: 0, limit: 100 } })
  const allProducts = productsQuery.data?.products ?? []
  const [otherStore, setOtherStore] = useState<{ id: string; name: string; opener: HTMLElement }>()
  // Result of the last "add": the cart is on another page, so it is confirmed here.
  const [addNotice, setAddNotice] = useState<'added' | 'failed'>()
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
  async function addProduct(id: string, store: { id: string; name: string }, opener: HTMLElement) {
    if (!signedIn) return void navigate(loginPath)
    // Cleared first, so adding again announces it again.
    setAddNotice(undefined)
    if (state.cart?.store && state.cart.store.id !== store.id) {
      setOtherStore({ ...store, opener })
      return
    }
    const result = await state.add(id)
    if (result === 'mismatch') setOtherStore({ ...store, opener })
    else setAddNotice(result)
  }

  const setSearch = (q: string) => setFilters({ q })

  return (
    <div className="min-h-screen bg-canvas text-text">
      <Navbar onSubmitSearch={openResults} loginPath={loginPath} signedIn={signedIn} cartCount={signedIn ? state.cart?.itemCount : 0} search={search} onSearchChange={setSearch} />
      <main id="home"><Storefront user={auth.user ?? undefined} favoriteIds={favorites} onFavorite={id => signedIn ? toggle(id) : void navigate(loginPath)} productsForLists={allProducts} busy={restoring || state.busy} onAdd={addProduct} page={page} category={category} storeId={storeId} onFilter={setFilters} onSubmitSearch={openResults} search={search} onSearchChange={setSearch} />{signedIn && auth.user && <ShopperLists user={auth.user} products={allProducts} cartStoreId={state.cart?.store?.id ?? undefined} cartStoreName={state.cart?.store?.name ?? undefined} cartBusy={state.busy} onAddShoppingList={state.addShoppingList} />}</main>
      {otherStore && <SwitchStoreDialog
        cartStoreName={state.cart?.store?.name ?? ''}
        newStoreName={otherStore.name}
        opener={otherStore.opener}
        busy={state.busy}
        failed={!!state.error}
        onCancel={() => setOtherStore(undefined)}
        onReturn={() => {
          setFilters({ store: state.cart?.store?.id ?? '', category: '', q: '' }, '#catalogo')
          setOtherStore(undefined)
        }}
        onConfirm={async () => {
          if (await state.startNew()) {
            setFilters({ store: otherStore.id, category: '', q: '' }, '#catalogo')
            setOtherStore(undefined)
          }
        }}
      />}
      {signedIn && <div className="pointer-events-none fixed inset-x-4 bottom-4 z-[1050] mx-auto max-w-md" role="status">
        {(addNotice === 'added' || (addNotice === 'failed' && state.error)) && <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-pressed bg-canvas py-2 pr-2 pl-4 shadow-l2">
          <p className="min-w-0 flex-1 text-sm font-medium">{addNotice === 'added' ? t('cart.added') : errorMessage(state.error)}</p>
          {addNotice === 'added' && <Link className="inline-flex min-h-11 shrink-0 items-center text-sm font-medium underline underline-offset-4" to={cartPath(location.search)}>{t('cart.viewCart')}</Link>}
          <Tooltip end text={t('cart.closeNotice')}><button className="icon-btn" type="button" aria-label={t('cart.closeNotice')} onClick={() => setAddNotice(undefined)}><StoreIcon name="x" size={20} /></button></Tooltip>
        </div>}
      </div>}
      <Footer />
    </div>
  )
}

export default StorefrontPage
