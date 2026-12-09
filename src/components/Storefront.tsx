import { useQuery } from '@apollo/client/react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { readCollection, type Collection } from '../catalog/collections'
import { PAGE_SIZE } from '../catalog/useCollectionPage'
import { formatMoney } from '../format'
import { CategoriesQuery, CollectionProductsQuery, ProductByIdQuery, ProductsQuery, StorefrontContentQuery, StoresQuery } from '../graphql/operations'
import { useDocumentTitle } from '../i18n/useDocumentTitle'
import { CatalogImage } from './CatalogImage'
import { CategoryIcon, StoreIcon } from './StoreIcon'

const ALL = ''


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

function DeliveryCard() {
  const { t } = useTranslation()
  const [mode, setMode] = useState<'delivery' | 'pickup'>('delivery')
  return <section className="delivery-card" id="delivery"><div><span className="section-kicker">{t('deliveryCard.kicker')}</span><h2>{mode === 'delivery' ? t('deliveryCard.deliveryTitle') : t('deliveryCard.pickupTitle')}</h2><p>{mode === 'delivery' ? t('deliveryCard.deliveryText') : t('deliveryCard.pickupText')}</p></div><div className="delivery-switch" role="group" aria-label={t('deliveryCard.kicker')}><button className={mode === 'delivery' ? 'selected' : ''} onClick={() => setMode('delivery')} type="button" aria-label={t('deliveryCard.deliveryOption')} aria-pressed={mode === 'delivery'}><StoreIcon name="truck" size={18} /><b>{t('deliveryCard.deliveryOption')}</b><small>{t('deliveryCard.deliveryPrice')}</small></button><button className={mode === 'pickup' ? 'selected' : ''} onClick={() => setMode('pickup')} type="button" aria-label={t('deliveryCard.pickupOption')} aria-pressed={mode === 'pickup'}><StoreIcon name="map-pin" size={18} /><b>{t('deliveryCard.pickupOption')}</b><small>{t('deliveryCard.pickupPrice')}</small></button></div></section>
}

function ProductCard({ product, onAdd, busy, favorite, onFavorite }: { product: CatalogProduct; onAdd: () => void; busy: boolean; favorite: boolean; onFavorite: () => void }) {
  const { t, i18n } = useTranslation()
  const discount = Math.round(product.activeDiscountPercent)
  const hasDiscount = discount > 0
  return (
    <article className="shop-card">
      <div className="shop-image-wrap">
        {hasDiscount && <span className="sale-badge">-{discount}%</span>}
        <button className="product-favorite" type="button" onClick={onFavorite} aria-label={t(favorite ? 'product.removeNamedFromFavorites' : 'product.addNamedToFavorites', { name: product.name })} aria-pressed={favorite}><StoreIcon name="heart" size={18} /></button>
        <CatalogImage imageUrl={product.imageUrl} alt={product.name} className="shop-card-product-image" />
      </div>
      <div className="shop-card-body">
        <div className="product-heading"><h3>{product.name}</h3><button className="add-button" type="button" disabled={busy || product.stock <= 0} onClick={onAdd} aria-label={t('product.addToCart', { name: product.name })}><StoreIcon name="plus" size={18} /></button></div>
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

function Storefront({ user, favoriteIds, onFavorite, productsForLists, category, storeId, page, onFilter, onSubmitSearch, onAdd, busy, search, onSearchChange }: StorefrontProps) {
  const { t, i18n } = useTranslation()
  useDocumentTitle('meta.title')
  const [darkMode, setDarkMode] = useState(false)

  const [bannerIndex, setBannerIndex] = useState(0)
  const [reducedMotion, setReducedMotion] = useState(() => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [bannerPaused, setBannerPaused] = useState(false)
  const [bannerFocused, setBannerFocused] = useState(false)
  const [bannerHovered, setBannerHovered] = useState(false)

  const location = useLocation()
  const collection = readCollection(new URLSearchParams(location.search).get('collection'))
  const categoriesQuery = useQuery(CategoriesQuery, { notifyOnNetworkStatusChange: true })
  const storesQuery = useQuery(StoresQuery)
  const contentStoreId = storeId || storesQuery.data?.stores[0]?.id || ''
  const contentQuery = useQuery(StorefrontContentQuery, { skip: !contentStoreId, variables: { storeId: contentStoreId } })
  const content = contentQuery.data?.storefrontContent
  const collectionId = content?.collections.find(item => item.slug === collection)?.id
  const collectionProductsQuery = useQuery(CollectionProductsQuery, {
    skip: !collection || !collectionId || !contentStoreId,
    variables: { collectionId: collectionId ?? '', storeId: contentStoreId, offset: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE + 1 },
    notifyOnNetworkStatusChange: true,
  })
  const productId = new URLSearchParams(location.search).get('product') ?? ''
  const productQuery = useQuery(ProductByIdQuery, { skip: !productId, variables: { id: productId } })
  function collectionLink(value: Collection, scopedStoreId = contentStoreId) {
    const params = new URLSearchParams(location.search)
    for (const key of ['category', 'page', 'q', 'product']) params.delete(key)
    params.set('collection', value)
    if (scopedStoreId) params.set('store', scopedStoreId)
    return '/?' + params.toString() + '#catalogo'
  }
  const productsQuery = useQuery(ProductsQuery, {
    skip: !!collection,
    variables: { storeId: storeId || null, categoryId: category || null, search: search.trim() || null, offset: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE + 1 },
    notifyOnNetworkStatusChange: true,
  })
  const categories = useMemo(
    () => [...(categoriesQuery.data?.categories ?? [])].sort((a, b) => a.sortOrder - b.sortOrder),
    [categoriesQuery.data],
  )
  const products = collection ? collectionProductsQuery.data?.collectionProducts : productsQuery.data?.products
  const loading = collection ? collectionProductsQuery.loading || (!collectionId && contentQuery.loading) : productsQuery.loading
  const error = collection ? collectionProductsQuery.error ?? contentQuery.error : productsQuery.error

  useEffect(() => {
    if (location.hash === '#catalogo') document.getElementById('catalogo')?.scrollIntoView?.()
  }, [collection, location.hash])

  const banners = content?.banners ?? []
  const currentBannerIndex = banners.length ? bannerIndex % banners.length : 0
  const banner = banners[currentBannerIndex]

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
      setBannerIndex((current) => (current + 1) % Math.max(banners.length, 1))
    }, 5000)
    return () => window.clearInterval(timer)
  }, [reducedMotion, bannerPaused, bannerFocused, bannerHovered, banners.length])

  function clearFilters(event: React.MouseEvent<HTMLAnchorElement>) {
    event.preventDefault()
    clearAllFilters()
  }

  function clearAllFilters() {
    onFilter({ q: '', category: '', collection: '' }, '#catalogo')
    document.getElementById('catalogo')?.scrollIntoView?.()
  }

  const retry = () => {
    if (collection) return void collectionProductsQuery.refetch().catch(() => undefined)
    void productsQuery.refetch().catch(() => undefined)
  }
  const retryCategories = () => { void categoriesQuery.refetch().catch(() => undefined) }
  const retryStores = () => { void storesQuery.refetch().catch(() => undefined) }

  return <div className={darkMode ? 'storefront dark-mode' : 'storefront'}>
    <div className="storefront-inner">
      {contentQuery.error && !content && <div className="state-box" role="alert"><span>{t('storefrontContent.error')}</span><button className="btn-brand" type="button" onClick={() => void contentQuery.refetch()}>{t('catalog.retry')}</button></div>}
      {banner && <section className="rotating-banner promotion-banner" aria-label={t('banners.ariaLabel')} aria-roledescription={t('banners.carouselRole')} onMouseEnter={() => setBannerHovered(true)} onMouseLeave={() => setBannerHovered(false)} onFocus={() => setBannerFocused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setBannerFocused(false) }}>
        <img className="promotion-banner-image" src={banner.imageUrl} alt={banner.imageAlt} loading={currentBannerIndex === 0 ? 'eager' : 'lazy'} fetchPriority={currentBannerIndex === 0 ? 'high' : 'auto'} />
        <Link className="btn-brand promotion-banner-action" to={banner.productId ? `/?store=${banner.storeId ?? contentStoreId}&product=${banner.productId}#catalogo` : collectionLink(content?.collections.find(item => item.id === banner.collectionId)?.slug ?? '', banner.storeId ?? contentStoreId)}>{banner.actionLabel}<span aria-hidden="true"><StoreIcon name="arrow-right" size={16} /></span></Link>
        {banners.length > 1 && <>
          <button className="banner-arrow banner-prev" type="button" onClick={() => setBannerIndex((currentBannerIndex - 1 + banners.length) % banners.length)} aria-label={t('banners.previous')}><StoreIcon name="chevron-left" size={18} /></button>
          <button className="banner-arrow banner-next" type="button" onClick={() => setBannerIndex((currentBannerIndex + 1) % banners.length)} aria-label={t('banners.next')}><StoreIcon name="chevron-right" size={18} /></button>
          <div className="banner-dots">{banners.map((item, index) => <button className={index === bannerIndex ? 'active' : ''} key={item.id} type="button" onClick={() => setBannerIndex(index)} aria-label={t('banners.goTo', { number: index + 1 })} aria-pressed={index === bannerIndex} />)}</div>
          {!reducedMotion && <button className="banner-toggle" type="button" aria-label={t(bannerPaused ? 'banners.resume' : 'banners.pause')} aria-pressed={bannerPaused} onClick={() => setBannerPaused((paused) => !paused)}>{t(bannerPaused ? 'banners.resumeShort' : 'banners.pauseShort')}</button>}
        </>}
      </section>}
      {productId && <section className="product-destination" aria-labelledby="destination-product-title">{productQuery.loading && !productQuery.data && <p role="status">{t('catalog.loading')}</p>}{productQuery.error && <div role="alert"><p>{t('catalog.errorTitle')}</p><button type="button" onClick={() => void productQuery.refetch()}>{t('catalog.retry')}</button></div>}{productQuery.data?.product && <article><Link to={{ pathname: '/', search: `?store=${productQuery.data.product.store.id}` }} aria-label={t('catalog.closeProduct')}><StoreIcon name="x" size={18} /></Link><CatalogImage imageUrl={productQuery.data.product.imageUrl} alt={productQuery.data.product.name} className="product-destination-image" /><div><h2 id="destination-product-title">{productQuery.data.product.name}</h2><p>{productQuery.data.product.description}</p><strong>{formatMoney(productQuery.data.product.effectivePrice, i18n.language)}</strong><button className="btn-brand" type="button" disabled={productQuery.data.product.stock < 1 || busy} onClick={() => onAdd(productQuery.data!.product!.id, productQuery.data!.product!.store)}>{t('product.addToCart', { name: productQuery.data.product.name })}</button></div></article>}{!productQuery.loading && !productQuery.error && !productQuery.data?.product && <p role="status">{t('catalog.productUnavailable')}</p>}</section>}
      <section className="category-section" id="categorias"><div className="section-heading"><div><span className="section-kicker">{t('categories.kicker')}</span><h2>{t('categories.title')}</h2></div><a href="#catalogo" onClick={clearFilters}>{t('categories.seeAll')}</a></div>
        <div className="category-pills">
          <button className={category === ALL ? 'active' : ''} onClick={() => onFilter({ category: ALL })} type="button" aria-pressed={category === ALL}><span aria-hidden="true"><StoreIcon name="list" size={18} /></span>{t('categories.all')}</button>
          {categories.map((item) => <button className={category === item.id ? 'active' : ''} key={item.id} onClick={() => onFilter({ category: item.id })} type="button" aria-pressed={category === item.id}><span aria-hidden="true"><CategoryIcon value={item.icon || item.name} /></span>{item.name}</button>)}
        </div>
        {categoriesQuery.loading && !categoriesQuery.data && <p className="state-note" role="status">{t('categories.loading')}</p>}
        {categoriesQuery.error && !categoriesQuery.data && <div className="state-note" role="alert"><p>{t('categories.error')}</p><button type="button" onClick={retryCategories}>{t('catalog.retryCategories')}</button></div>}
      </section>
      <section className="products-section" id="catalogo" aria-busy={loading}><div className="section-heading"><div><span className="section-kicker">{t('catalog.kicker')}</span><h2>{t('catalog.title')}</h2></div><div className="section-tools"><label>{t('catalog.store')} <select value={storeId} onChange={e => onFilter({ store: e.target.value })}><option value="">{t('catalog.allStores')}</option>{storesQuery.data?.stores.map(store => <option value={store.id} key={store.id}>{store.name}</option>)}</select></label><input onKeyDown={e => { if (e.key === 'Enter') onSubmitSearch() }} value={search} onChange={(e) => onSearchChange(e.target.value)} placeholder={t('catalog.searchPlaceholder')} aria-label={t('catalog.searchLabel')} /><button type="button" onClick={() => setDarkMode((value) => !value)} aria-label={t('catalog.themeToggle')}><StoreIcon name={darkMode ? 'sun' : 'moon'} size={18} /></button></div></div>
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
        {products && products.length === 0 && <section className="catalog-empty-state" role="status" aria-labelledby="catalog-empty-title">
          <span className="catalog-empty-state__icon" aria-hidden="true">
            {collection || category || search.trim() ? <svg viewBox="0 0 24 24" fill="none"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.4 4.4M8 10.8h5.6" /></svg> : <svg viewBox="0 0 24 24" fill="none"><path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5v-9Z" /><path d="M4.3 7.7 12 12l7.7-4.3M12 12v8.5" /></svg>}
          </span>
          <h3 id="catalog-empty-title">{t(collection || category || search.trim() ? 'catalog.emptySearchTitle' : 'catalog.emptyCatalogTitle')}</h3>
          <p>{t(collection || category || search.trim() ? 'catalog.emptySearch' : 'catalog.emptyCatalog')}</p>
          {collection || category || search.trim() ? <button type="button" onClick={clearAllFilters}>{t('catalog.clear')}</button> : <button type="button" onClick={retry}>{t('catalog.refreshCatalog')}</button>}
        </section>}
        {storesQuery.error && <div role="alert" className="state-note"><span>{t('catalog.storeError')}</span><button type="button" onClick={retryStores}>{t('catalog.retryStores')}</button></div>}
        {(page > 1 || (products?.length ?? 0) > PAGE_SIZE) && <nav className="flex gap-4 py-4" aria-label={t('catalog.pages')}>
          <button disabled={page === 1} onClick={() => onFilter({ page: String(page - 1) })}>{t('catalog.previous')}</button>
          <span>{t('catalog.page', { page })}</span>
          <button disabled={(products?.length ?? 0) <= PAGE_SIZE} onClick={() => onFilter({ page: String(page + 1) })}>{t('catalog.next')}</button>
        </nav>}
      </section>
      <section className="portfolio-section" id="portafolios"><div className="section-heading"><div><span className="section-kicker">{t('portfolios.kicker')}</span><h2>{t('portfolios.title')}</h2></div><a href="#catalogo" onClick={clearFilters}>{t('portfolios.seeAll')}</a></div>{contentQuery.loading && !content && <p className="state-note" role="status">{t('storefrontContent.loading')}</p>}{content?.portfolios.length === 0 && <p className="state-note">{t('storefrontContent.emptyPortfolios')}</p>}<div className="portfolio-grid">{content?.portfolios.map(portfolio => <Link className="portfolio-card promotion-portfolio" key={portfolio.id} to={collectionLink(content.collections.find(item => item.id === portfolio.collectionId)?.slug ?? '', portfolio.storeId ?? contentStoreId)}><CatalogImage imageUrl={portfolio.imageUrl} alt={portfolio.imageAlt ?? portfolio.name} className="portfolio-card-image" /><strong>{portfolio.name}</strong><small>{portfolio.description}</small></Link>)}</div></section>
      <section id="favoritos" className="my-8" aria-label={t('personal.favorites')}>
        <h2 className="text-xl font-semibold">{t('personal.favorites')}</h2>
        {favoriteIds.length === 0 && <p>{t('personal.favoritesEmpty')}</p>}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">{productsForLists.filter(product => favoriteIds.includes(product.id)).map(product => <ProductCard key={product.id} product={product} busy={busy} favorite onAdd={() => onAdd(product.id, product.store)} onFavorite={() => onFavorite(product.id)} />)}</div>
      </section>
      <DeliveryCard />
      <section className="personal-section" id="perfil"><div><span className="section-kicker">{t('personal.kicker')}</span><h2>{t('personal.title')}</h2><p>{t('personal.text')}</p></div><div className="personal-actions"><a href="#favoritos"><b aria-hidden="true"><StoreIcon name="heart" size={18} /></b><span>{t('personal.favorites')}</span><small>{t('personal.favoritesCount', { count: favoriteIds.length })}</small></a>{user && <a href="#listas"><b aria-hidden="true"><StoreIcon name="list" size={18} /></b><span>{t('personal.lists')}</span><small>{t('personal.listsHint')}</small></a>}<Link to="/mis-pedidos"><b aria-hidden="true"><StoreIcon name="package" size={18} /></b><span>{t('personal.orders')}</span><small>{t('personal.ordersHint')}</small></Link></div></section>
    </div>
  </div>
}

export default Storefront
