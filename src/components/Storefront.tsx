import { useQuery } from '@apollo/client/react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { collectionUrl, readCollection, type Collection } from '../catalog/collections'
import { PAGE_SIZE, useCollectionPage } from '../catalog/useCollectionPage'
import { categoryEmoji } from '../categoryIcon'
import { formatMoney } from '../format'
import { CategoriesQuery, ProductsQuery, StoresQuery } from '../graphql/operations'
import { useDocumentTitle } from '../i18n/useDocumentTitle'

const ALL = ''


const bannerKeys = [
  { key: 'best', theme: 'banner-orange' },
  { key: 'fresh', theme: 'banner-green' },
  { key: 'pantry', theme: 'banner-cream' },
  { key: 'deals', theme: 'banner-coral' },
  { key: 'delivery', theme: 'banner-amber' },
] as const

type CatalogProduct = {
  id: string
  name: string
  price: number
  effectivePrice: number
  activeDiscountPercent: number
  stock: number
  imageUrl: string | null
  store: { id: string; name: string }
  category: { id: string; name: string }
}

function Lines({ text }: { text: string }) {
  return <>{text.split('\n').map((line, index) => <span key={index}>{line}<br /></span>)}</>
}

function DeliveryCard() {
  const { t } = useTranslation()
  const [mode, setMode] = useState<'delivery' | 'pickup'>('delivery')
  return <section className="delivery-card" id="delivery"><div><span className="section-kicker">{t('deliveryCard.kicker')}</span><h2>{mode === 'delivery' ? t('deliveryCard.deliveryTitle') : t('deliveryCard.pickupTitle')}</h2><p>{mode === 'delivery' ? t('deliveryCard.deliveryText') : t('deliveryCard.pickupText')}</p><button className="btn-brand" type="button">{mode === 'delivery' ? t('deliveryCard.deliveryAction') : t('deliveryCard.pickupAction')} <span>→</span></button></div><div className="delivery-switch" role="group" aria-label={t('deliveryCard.kicker')}><button className={mode === 'delivery' ? 'selected' : ''} onClick={() => setMode('delivery')} type="button" aria-label={t('deliveryCard.deliveryOption')} aria-pressed={mode === 'delivery'}>🚲<b>{t('deliveryCard.deliveryOption')}</b><small>{t('deliveryCard.deliveryPrice')}</small></button><button className={mode === 'pickup' ? 'selected' : ''} onClick={() => setMode('pickup')} type="button" aria-label={t('deliveryCard.pickupOption')} aria-pressed={mode === 'pickup'}>📍<b>{t('deliveryCard.pickupOption')}</b><small>{t('deliveryCard.pickupPrice')}</small></button></div></section>
}

function ProductCard({ product, onAdd, busy, favorite, onFavorite }: { product: CatalogProduct; onAdd: () => void; busy: boolean; favorite: boolean; onFavorite: () => void }) {
  const { t, i18n } = useTranslation()
  const discount = Math.round(product.activeDiscountPercent)
  const hasDiscount = discount > 0
  return (
    <article className="shop-card">
      <div className="shop-image-wrap">
        {hasDiscount && <span className="sale-badge">-{discount}%</span>}
        <button className="product-favorite" type="button" onClick={onFavorite} aria-label={t(favorite ? 'product.removeNamedFromFavorites' : 'product.addNamedToFavorites', { name: product.name })} aria-pressed={favorite}>♡</button>
        {product.imageUrl
          ? <img src={product.imageUrl} alt={product.name} loading="lazy" />
          : <div className="product-placeholder" role="img" aria-label={t('product.noImage')}>🛒</div>}
      </div>
      <div className="shop-card-body">
        <div className="product-heading"><h3>{product.name}</h3><button className="add-button" type="button" disabled={busy || product.stock <= 0} onClick={onAdd} aria-label={t('product.addToCart', { name: product.name })}>+</button></div>
        <p>{product.store.name}</p>
        <div className="product-meta">
          <div><strong>{formatMoney(product.effectivePrice, i18n.language)}</strong>{hasDiscount && <del>{formatMoney(product.price, i18n.language)}</del>}</div>
          <small className={product.stock < 10 ? 'low-stock' : ''}>{t('product.inStock', { count: product.stock })}</small>
        </div>
      </div>
    </article>
  )
}

type StorefrontProps = {
  busy: boolean
  user?: import('../auth/AuthContext').AuthUser
  favoriteIds: string[]
  onFavorite: (id: string) => void
  productsForLists: CatalogProduct[]
  onAdd: (id: string, store: CatalogProduct['store']) => void
  category: string
  storeId: string
  page: number
  onFilter: (changes: Record<string, string>, hash?: string) => void
  onSubmitSearch: () => void
  search: string
  onSearchChange: (value: string) => void
}

function Storefront({ favoriteIds, onFavorite, productsForLists, category, storeId, page, onFilter, onSubmitSearch, onAdd, busy, search, onSearchChange }: StorefrontProps) {
  const { t } = useTranslation()
  useDocumentTitle('meta.title')
  const [darkMode, setDarkMode] = useState(false)

  const [bannerIndex, setBannerIndex] = useState(0)
  const [reducedMotion, setReducedMotion] = useState(() => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [bannerPaused, setBannerPaused] = useState(false)
  const [bannerFocused, setBannerFocused] = useState(false)
  const [bannerHovered, setBannerHovered] = useState(false)

  const location = useLocation()
  const collection = readCollection(new URLSearchParams(location.search).get('collection'))
  const selection = useCollectionPage(collection, storeId, category, search, page)
  function collectionLink(value: Collection) {
    return collectionUrl(location.search, value)
  }
  const categoriesQuery = useQuery(CategoriesQuery, { notifyOnNetworkStatusChange: true })
  const storesQuery = useQuery(StoresQuery)
  const productsQuery = useQuery(ProductsQuery, {
    skip: !!collection,
    variables: { storeId: storeId || null, categoryId: category || null, search: search.trim() || null, offset: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE + 1 },
    notifyOnNetworkStatusChange: true,
  })
  const categories = useMemo(
    () => [...(categoriesQuery.data?.categories ?? [])].sort((a, b) => a.sortOrder - b.sortOrder),
    [categoriesQuery.data],
  )
  const products = collection ? selection.products : productsQuery.data?.products
  const loading = collection ? selection.loading : productsQuery.loading
  const error = collection ? selection.error : productsQuery.error

  useEffect(() => {
    if (location.hash === '#catalogo') document.getElementById('catalogo')?.scrollIntoView?.()
  }, [collection, location.hash])

  const banner = bannerKeys[bannerIndex]

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light'
    return () => {
      delete document.documentElement.dataset.theme
    }
  }, [darkMode])

  useEffect(() => {
    const preference = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!preference) return
    const update = () => setReducedMotion(preference.matches)
    preference.addEventListener('change', update)
    return () => preference.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (reducedMotion || bannerPaused || bannerFocused || bannerHovered) return
    const timer = window.setInterval(() => {
      setBannerIndex((current) => (current + 1) % bannerKeys.length)
    }, 5000)
    return () => window.clearInterval(timer)
  }, [reducedMotion, bannerPaused, bannerFocused, bannerHovered])

  function clearFilters(event: React.MouseEvent<HTMLAnchorElement>) {
    event.preventDefault()
    clearAllFilters()
  }

  function clearAllFilters() {
    onFilter({ q: '', category: '', collection: '' }, '#catalogo')
    document.getElementById('catalogo')?.scrollIntoView?.()
  }

  const retry = () => {
    if (collection) return selection.retry()
    void productsQuery.refetch().catch(() => undefined)
  }
  const retryCategories = () => { void categoriesQuery.refetch().catch(() => undefined) }
  const retryStores = () => { void storesQuery.refetch().catch(() => undefined) }

  return <div className={darkMode ? 'storefront dark-mode' : 'storefront'}>
    <div className="storefront-inner">
      <section className={`rotating-banner ${banner.theme}`} aria-label={t('banners.ariaLabel')} aria-roledescription={t('banners.carouselRole')} onMouseEnter={() => setBannerHovered(true)} onMouseLeave={() => setBannerHovered(false)} onFocus={() => setBannerFocused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setBannerFocused(false) }}>
        <div className="banner-content" role="group" aria-roledescription={t('banners.slideRole')} aria-label={t('banners.slide', { number: bannerIndex + 1, count: bannerKeys.length })}><span>{t(`banners.${banner.key}.eyebrow`)}</span><h1><Lines text={t(`banners.${banner.key}.title`)} /></h1><p>{t(`banners.${banner.key}.description`)}</p><Link className="btn-brand" to={banner.key === 'deals' ? collectionLink('offers') : banner.key === 'fresh' || banner.key === 'pantry' ? collectionLink(banner.key) : location.search + (banner.key === 'delivery' ? '#delivery' : '#catalogo')}>{t(`banners.${banner.key}.action`)} <span aria-hidden="true">→</span></Link></div>
        <img src="/pickaroo-kangaroo.png" alt={t('banners.mascotAlt')} />
        <button className="banner-arrow banner-prev" type="button" onClick={() => setBannerIndex((bannerIndex - 1 + bannerKeys.length) % bannerKeys.length)} aria-label={t('banners.previous')}>‹</button>
        <button className="banner-arrow banner-next" type="button" onClick={() => setBannerIndex((bannerIndex + 1) % bannerKeys.length)} aria-label={t('banners.next')}>›</button>
        <div className="banner-dots">{bannerKeys.map((item, index) => <button className={index === bannerIndex ? 'active' : ''} key={item.key} type="button" onClick={() => setBannerIndex(index)} aria-label={t('banners.goTo', { number: index + 1 })} aria-pressed={index === bannerIndex} />)}</div>
        {!reducedMotion && <button className="banner-toggle" type="button" aria-label={t(bannerPaused ? 'banners.resume' : 'banners.pause')} aria-pressed={bannerPaused} onClick={() => setBannerPaused((paused) => !paused)}>{bannerPaused ? '▶' : 'Ⅱ'}</button>}
      </section>
      <section className="category-section" id="categorias"><div className="section-heading"><div><span className="section-kicker">{t('categories.kicker')}</span><h2>{t('categories.title')}</h2></div><a href="#catalogo" onClick={clearFilters}>{t('categories.seeAll')}</a></div>
        <div className="category-pills">
          <button className={category === ALL ? 'active' : ''} onClick={() => onFilter({ category: ALL })} type="button" aria-pressed={category === ALL}><span aria-hidden="true">✦</span>{t('categories.all')}</button>
          {categories.map((item) => <button className={category === item.id ? 'active' : ''} key={item.id} onClick={() => onFilter({ category: item.id })} type="button" aria-pressed={category === item.id}><span aria-hidden="true">{categoryEmoji(item.icon)}</span>{item.name}</button>)}
        </div>
        {categoriesQuery.loading && !categoriesQuery.data && <p className="state-note" role="status">{t('categories.loading')}</p>}
        {categoriesQuery.error && !categoriesQuery.data && <div className="state-note" role="alert"><p>{t('categories.error')}</p><button type="button" onClick={retryCategories}>{t('catalog.retryCategories')}</button></div>}
      </section>
      <section className="products-section" id="catalogo" aria-busy={loading}><div className="section-heading"><div><span className="section-kicker">{t('catalog.kicker')}</span><h2>{t('catalog.title')}</h2></div><div className="section-tools"><label>{t('catalog.store')} <select value={storeId} onChange={e => onFilter({ store: e.target.value })}><option value="">{t('catalog.allStores')}</option>{storesQuery.data?.stores.map(store => <option value={store.id} key={store.id}>{store.name}</option>)}</select></label><input onKeyDown={e => { if (e.key === 'Enter') onSubmitSearch() }} value={search} onChange={(e) => onSearchChange(e.target.value)} placeholder={t('catalog.searchPlaceholder')} aria-label={t('catalog.searchLabel')} /><button type="button" onClick={() => setDarkMode((value) => !value)} aria-label={t('catalog.themeToggle')}>{darkMode ? '☀️' : '◐'}</button></div></div>
        {(collection || category || search.trim()) && <div className="flex flex-wrap items-center gap-3 py-3" aria-live="polite">
          <strong>{t('catalog.filters')}</strong>
          {collection && <span>{t('catalog.collections.' + collection)}</span>}
          {category && <span>{categories.find(item => item.id === category)?.name}</span>}
          {search.trim() && <span>{search.trim()}</span>}
          <a href="#catalogo" onClick={clearFilters}>{t('catalog.clear')}</a>
        </div>}
        {loading && !products && <div className="state-box" role="status"><span className="spinner" aria-hidden="true" /><span>{t('catalog.loading')}</span></div>}
        {loading && products && <p role="status" className="state-note">{t('catalog.updating')}</p>}
        {error && !loading && <div className="state-box" role="alert"><strong>{products ? t('catalog.refreshErrorTitle') : t('catalog.errorTitle')}</strong><span>{products ? t('catalog.refreshErrorHint') : t('catalog.errorHint')}</span><button className="btn-brand" type="button" onClick={retry}>{t('catalog.retry')}</button></div>}
        {products && <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">{products.slice(0, PAGE_SIZE).map((product) => <ProductCard key={product.id} product={product} busy={busy} favorite={favoriteIds.includes(product.id)} onAdd={() => onAdd(product.id, product.store)} onFavorite={() => onFavorite(product.id)}  />)}</div>}
        {products && products.length === 0 && <div className="empty-state state-note"><p role="status">{collection || category || search.trim() ? t('catalog.emptySearch') : t('catalog.emptyCatalog')}</p>{collection || category || search.trim() ? <button type="button" onClick={clearAllFilters}>{t('catalog.clear')}</button> : <button type="button" onClick={retry}>{t('catalog.refreshCatalog')}</button>}</div>}
        {storesQuery.error && <div role="alert" className="state-note"><span>{t('catalog.storeError')}</span><button type="button" onClick={retryStores}>{t('catalog.retryStores')}</button></div>}
        {(page > 1 || (products?.length ?? 0) > PAGE_SIZE) && <nav className="flex gap-4 py-4" aria-label={t('catalog.pages')}>
          <button disabled={page === 1} onClick={() => onFilter({ page: String(page - 1) })}>{t('catalog.previous')}</button>
          <span>{t('catalog.page', { page })}</span>
          <button disabled={(products?.length ?? 0) <= PAGE_SIZE} onClick={() => onFilter({ page: String(page + 1) })}>{t('catalog.next')}</button>
        </nav>}
      </section>
      <section className="portfolio-section" id="portafolios"><div className="section-heading"><div><span className="section-kicker">{t('portfolios.kicker')}</span><h2>{t('portfolios.title')}</h2></div><a href="#catalogo" onClick={clearFilters}>{t('portfolios.seeAll')}</a></div><div className="portfolio-grid"><Link className="portfolio-card portfolio-fresh" to={collectionLink('fresh')}><span>{t('portfolios.weekKicker')}</span><strong><Lines text={t('portfolios.weekTitle')} /></strong><small>{t('portfolios.weekAction')}</small></Link><Link className="portfolio-card portfolio-pantry" to={collectionLink('pantry')}><span>{t('portfolios.pantryKicker')}</span><strong><Lines text={t('portfolios.pantryTitle')} /></strong><small>{t('portfolios.pantryAction')}</small></Link><Link className="portfolio-card portfolio-coffee" to={collectionLink('coffee')}><span>{t('portfolios.enjoyKicker')}</span><strong><Lines text={t('portfolios.enjoyTitle')} /></strong><small>{t('portfolios.enjoyAction')}</small></Link></div></section>
      <section id="favoritos" className="my-8" aria-label={t('personal.favorites')}>
        <h2 className="text-xl font-bold">{t('personal.favorites')}</h2>
        {favoriteIds.length === 0 && <p>{t('personal.favoritesEmpty')}</p>}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">{productsForLists.filter(product => favoriteIds.includes(product.id)).map(product => <ProductCard key={product.id} product={product} busy={busy} favorite onAdd={() => onAdd(product.id, product.store)} onFavorite={() => onFavorite(product.id)} />)}</div>
      </section>
      <DeliveryCard />
      <section className="personal-section" id="perfil"><div><span className="section-kicker">{t('personal.kicker')}</span><h2>{t('personal.title')}</h2><p>{t('personal.text')}</p></div><div className="personal-actions"><a href="#favoritos"><b>♡</b><span>{t('personal.favorites')}</span><small>{t('personal.favoritesCount', { count: favoriteIds.length })}</small></a><a href="#listas"><b>☷</b><span>{t('personal.lists')}</span><small>{t('personal.listsHint')}</small></a><Link to="/mis-pedidos"><b>⌁</b><span>{t('personal.orders')}</span><small>{t('personal.ordersHint')}</small></Link></div></section>
    </div>
  </div>
}

export default Storefront
