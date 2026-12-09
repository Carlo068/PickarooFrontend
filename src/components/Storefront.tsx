import { useQuery } from '@apollo/client/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { readCollection, type Collection } from '../catalog/collections'
import { PAGE_SIZE } from '../catalog/useCollectionPage'
import { formatMoney } from '../format'
import { CategoriesQuery, CollectionProductsQuery, ProductByIdQuery, ProductsQuery, StorefrontContentQuery, StoresQuery } from '../graphql/operations'
import { useDocumentTitle } from '../i18n/useDocumentTitle'
import { CatalogImage } from './CatalogImage'
import { EmptyState } from './EmptyState'
import { CopyErrorDetails } from './ErrorNotice'
import { Skeleton, SkeletonBlock } from './Skeleton'
import { CategoryIcon, StoreIcon } from './StoreIcon'
import { Tooltip } from './Tooltip'

const ALL = ''

/** Product grids: 2 columns on mobile, 3 on tablet, 4 on desktop and 5 on wide screens. */
const PRODUCT_GRID = 'grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'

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

/** Section title row: display heading (with an optional kicker) on the left, an action or tools on the right. */
function SectionHeading({ kicker, title, id, children }: { kicker?: string; title: string; id?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {kicker && <span className="section-kicker">{kicker}</span>}
        <h2 id={id} className="mt-1 text-title-card font-bold md:text-display-section">{title}</h2>
      </div>
      {children}
    </div>
  )
}

/** The one brand-orange promo band of the page. */
function DeliveryCard() {
  const { t } = useTranslation()
  const [mode, setMode] = useState<'delivery' | 'pickup'>('delivery')
  const option = (value: 'delivery' | 'pickup', icon: 'truck' | 'map-pin', label: string, price: string) => (
    <button
      className={`grid min-w-0 flex-1 gap-1 rounded-2xl border-2 bg-white p-4 text-left text-on-brand md:min-w-44 ${mode === value ? 'border-on-brand' : 'border-transparent hover:border-on-brand/30'}`}
      onClick={() => setMode(value)} type="button" aria-label={label} aria-pressed={mode === value}
    >
      <StoreIcon name={icon} size={22} />
      <b className="mt-2 text-base font-medium">{label}</b>
      <small className="text-sm">{price}</small>
    </button>
  )
  return (
    <section className="bg-brand text-on-brand" id="delivery">
      <div className="page-container grid items-center gap-8 py-12 md:py-16 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="max-w-2xl">
          <span className="text-sm font-medium">{t('deliveryCard.kicker')}</span>
          <h2 className="mt-2 text-title-card font-bold md:text-display-promo">{mode === 'delivery' ? t('deliveryCard.deliveryTitle') : t('deliveryCard.pickupTitle')}</h2>
          <p className="mt-3 text-lead font-medium">{mode === 'delivery' ? t('deliveryCard.deliveryText') : t('deliveryCard.pickupText')}</p>
        </div>
        <div className="flex gap-3" role="group" aria-label={t('deliveryCard.kicker')}>
          {option('delivery', 'truck', t('deliveryCard.deliveryOption'), t('deliveryCard.deliveryPrice'))}
          {option('pickup', 'map-pin', t('deliveryCard.pickupOption'), t('deliveryCard.pickupPrice'))}
        </div>
      </div>
    </section>
  )
}

function ProductCard({ product, onAdd, busy, favorite, onFavorite }: { product: CatalogProduct; onAdd: (opener: HTMLElement) => void; busy: boolean; favorite: boolean; onFavorite: () => void }) {
  const { t, i18n } = useTranslation()
  const discount = Math.round(product.activeDiscountPercent)
  const hasDiscount = discount > 0
  return (
    <article className="flex min-w-0 flex-col rounded-2xl border border-canvas-soft bg-canvas">
      <div className="relative aspect-[4/3]">
        <CatalogImage imageUrl={product.imageUrl} alt={product.name} className="absolute inset-0 rounded-t-[15px]" />
        {hasDiscount && <span className="badge badge-ink absolute top-3 left-3 z-[1]">-{discount}%</span>}
        <Tooltip end className="absolute top-2 right-2 z-[1]" text={t(favorite ? 'product.removeFromFavorites' : 'product.addToFavorites')}>
          <button className="icon-btn icon-btn-float" type="button" onClick={onFavorite} aria-label={t(favorite ? 'product.removeNamedFromFavorites' : 'product.addNamedToFavorites', { name: product.name })} aria-pressed={favorite}>
            <StoreIcon name="heart" size={20} className={favorite ? 'fill-current text-brand' : undefined} />
          </button>
        </Tooltip>
        <Tooltip end className="absolute right-2 bottom-2 z-[1]" text={t('product.addToCartShort')}>
          <button className="icon-btn icon-btn-float" type="button" disabled={busy || product.stock <= 0} onClick={event => onAdd(event.currentTarget)} aria-label={t('product.addToCart', { name: product.name })}>
            <StoreIcon name="plus" size={22} />
          </button>
        </Tooltip>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3 md:p-4">
        <h3 className="line-clamp-2 text-base leading-5 font-medium">{product.name}</h3>
        <p className="truncate text-sm text-body">{product.store.name}</p>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-x-2 gap-y-1 pt-2">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <strong className="text-base font-medium">{formatMoney(product.effectivePrice, i18n.language)}</strong>
            {hasDiscount && <del className="text-xs text-body">{formatMoney(product.price, i18n.language)}</del>}
          </div>
          <small className={`text-xs ${product.stock < 10 ? 'font-medium text-negative' : 'text-body'}`}>{t('product.inStock', { count: product.stock })}</small>
        </div>
      </div>
    </article>
  )
}

/** The product grid while it loads. */
function ProductGridSkeleton({ label }: { label: string }) {
  return (
    <Skeleton label={label} className="min-h-96">
      <div className={PRODUCT_GRID}>
        {Array.from({ length: 10 }, (_, card) => (
          <div key={card} className="rounded-2xl border border-canvas-soft">
            <SkeletonBlock className="aspect-[4/3] rounded-b-none rounded-t-[15px]" />
            <div className="grid gap-2 p-3 md:p-4"><SkeletonBlock className="h-5" /><SkeletonBlock className="h-5 w-2/3" /><SkeletonBlock className="h-5 w-1/2" /></div>
          </div>
        ))}
      </div>
    </Skeleton>
  )
}

type StorefrontProps = {
  busy: boolean
  user?: import('../auth/AuthContext').AuthUser
  favoriteIds: string[]
  onFavorite: (id: string) => void
  productsForLists: CatalogProduct[]
  /** `opener` is the button pressed: a dialog opened by it gives the focus back. */
  onAdd: (id: string, store: CatalogProduct['store'], opener: HTMLElement) => void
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
    // Also what brings a link from another page (the cart's header, the footer) to its section.
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView?.()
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

  // "/" goes to the search of the catalog, unless something is being typed.
  const catalogSearch = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || target.closest?.('input, select, textarea, dialog')) return
      event.preventDefault()
      catalogSearch.current?.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  const retry = () => {
    if (collection) return void collectionProductsQuery.refetch().catch(() => undefined)
    void productsQuery.refetch().catch(() => undefined)
  }
  const retryCategories = () => { void categoriesQuery.refetch().catch(() => undefined) }
  const retryStores = () => { void storesQuery.refetch().catch(() => undefined) }
  const filtered = !!(collection || category || search.trim())
  const destination = productQuery.data?.product

  return <div className={darkMode ? 'storefront dark-mode bg-canvas text-text' : 'storefront bg-canvas text-text'}>
    {/* Hero band: headline on the left, the store picker card on the right, promotions below. */}
    <section className="bg-canvas-soft" aria-labelledby="hero-title">
      <div className="page-container py-10 md:py-14">
        <div className="grid items-end gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-12">
          <div>
            <h1 id="hero-title" className="text-display-section font-bold md:text-display-hero">{t('hero.title')}</h1>
            <p className="mt-4 max-w-xl text-lead font-medium text-body">{t('hero.text')}</p>
          </div>
          <div className="rounded-2xl border border-canvas-soft bg-canvas p-4 md:p-6">
            <h2 className="text-title-small font-bold">{t('hero.storeTitle')}</h2>
            <label className="mt-4 flex flex-col gap-2 text-sm font-medium" htmlFor="store-picker">{t('catalog.store')}</label>
            <select id="store-picker" className="form-control mt-2" value={storeId} onChange={e => onFilter({ store: e.target.value })}>
              <option value="">{t('catalog.allStores')}</option>
              {storesQuery.data?.stores.map(store => <option value={store.id} key={store.id}>{store.name}</option>)}
            </select>
            {storesQuery.error && <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 text-sm text-body"><span>{t('catalog.storeError')}</span><button type="button" onClick={retryStores}>{t('catalog.retryStores')}</button></div>}
            <a className="btn-primary btn-lg btn-block mt-4" href="#catalogo">{t('hero.cta')}</a>
          </div>
        </div>
        {contentQuery.error && !content && <div className="state-box" role="alert"><span>{t('storefrontContent.error')}</span><button className="btn-secondary" type="button" onClick={() => void contentQuery.refetch()}>{t('catalog.retry')}</button><CopyErrorDetails error={contentQuery.error} operation="StorefrontContent" /></div>}
        {banner && <section className="mt-8 md:mt-10" aria-label={t('banners.ariaLabel')} aria-roledescription={t('banners.carouselRole')} onMouseEnter={() => setBannerHovered(true)} onMouseLeave={() => setBannerHovered(false)} onFocus={() => setBannerFocused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setBannerFocused(false) }}>
          <div className="overflow-hidden rounded-2xl bg-band">
            <img className="block aspect-[3.3/1] w-full object-cover" src={banner.imageUrl} alt={banner.imageAlt} loading={currentBannerIndex === 0 ? 'eager' : 'lazy'} fetchPriority={currentBannerIndex === 0 ? 'high' : 'auto'} />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            {banners.length > 1 ? <div className="flex items-center">
              {banners.map((item, index) => <Tooltip key={item.id} text={t('banners.goTo', { number: index + 1 })}><button className="grid size-11 place-items-center" type="button" onClick={() => setBannerIndex(index)} aria-label={t('banners.goTo', { number: index + 1 })} aria-pressed={index === bannerIndex}>
                <span aria-hidden="true" className={`block h-2 rounded-full ${index === bannerIndex ? 'w-6 bg-brand' : 'w-2 bg-control'}`} />
              </button></Tooltip>)}
            </div> : <span />}
            <div className="flex items-center gap-2">
              {banners.length > 1 && <>
                {!reducedMotion && <button className="btn-secondary min-h-11 px-4 py-2 text-sm" type="button" aria-label={t(bannerPaused ? 'banners.resume' : 'banners.pause')} aria-pressed={bannerPaused} onClick={() => setBannerPaused((paused) => !paused)}>{t(bannerPaused ? 'banners.resumeShort' : 'banners.pauseShort')}</button>}
                <Tooltip text={t('banners.previous')}><button className="icon-btn bg-canvas" type="button" onClick={() => setBannerIndex((currentBannerIndex - 1 + banners.length) % banners.length)} aria-label={t('banners.previous')}><StoreIcon name="chevron-left" size={20} /></button></Tooltip>
                <Tooltip text={t('banners.next')}><button className="icon-btn bg-canvas" type="button" onClick={() => setBannerIndex((currentBannerIndex + 1) % banners.length)} aria-label={t('banners.next')}><StoreIcon name="chevron-right" size={20} /></button></Tooltip>
              </>}
              <Link className="btn-secondary min-h-11 px-4 py-2 text-sm" to={banner.productId ? `/?store=${banner.storeId ?? contentStoreId}&product=${banner.productId}#catalogo` : collectionLink(content?.collections.find(item => item.id === banner.collectionId)?.slug ?? '', banner.storeId ?? contentStoreId)}>{banner.actionLabel}<span aria-hidden="true"><StoreIcon name="arrow-right" size={16} /></span></Link>
            </div>
          </div>
        </section>}
      </div>
    </section>

    {productId && <section className="page-container pt-10" aria-labelledby="destination-product-title">
      {productQuery.loading && !productQuery.data && <Skeleton label={t('catalog.loading')}><div className="grid gap-6 rounded-2xl border border-canvas-soft p-4 md:grid-cols-2 md:gap-10 md:p-6"><SkeletonBlock className="aspect-[4/3]" /><div className="grid content-start gap-4 md:py-4"><SkeletonBlock className="h-10" /><SkeletonBlock className="h-6 w-2/3" /><SkeletonBlock className="h-14" /></div></div></Skeleton>}
      {productQuery.error && <div role="alert" className="state-box"><p>{t('catalog.errorTitle')}</p><button className="btn-secondary" type="button" onClick={() => void productQuery.refetch()}>{t('catalog.retry')}</button><CopyErrorDetails error={productQuery.error} operation="ProductById" /></div>}
      {destination && <article className="relative grid gap-6 rounded-2xl border border-canvas-soft bg-canvas p-4 md:grid-cols-2 md:gap-10 md:p-6">
        <CatalogImage imageUrl={destination.imageUrl} alt={destination.name} className="aspect-[4/3] w-full rounded-2xl" />
        <div className="flex flex-col gap-4 md:py-4">
          <h2 id="destination-product-title" className="pr-12 text-title-card font-bold md:text-display-promo">{destination.name}</h2>
          {destination.description && <p className="text-body">{destination.description}</p>}
          <strong className="text-title-small font-bold">{formatMoney(destination.effectivePrice, i18n.language)}</strong>
          <button className="btn-primary btn-lg mt-auto w-full md:w-fit" type="button" disabled={destination.stock < 1 || busy} onClick={event => onAdd(destination.id, destination.store, event.currentTarget)}>{t('product.addToCart', { name: destination.name })}</button>
        </div>
        <Tooltip end className="absolute top-4 right-4 md:top-6 md:right-6" text={t('catalog.closeProduct')}><Link className="icon-btn" to={{ pathname: '/', search: `?store=${destination.store.id}` }} aria-label={t('catalog.closeProduct')}><StoreIcon name="x" size={20} /></Link></Tooltip>
      </article>}
      {!productQuery.loading && !productQuery.error && !destination && <div className="state-box"><p role="status">{t('catalog.productUnavailable')}</p><Link className="btn-secondary" to="/#catalogo">{t('cart.emptyAction')}</Link></div>}
    </section>}

    <section className="page-container pt-10 md:pt-14" id="categorias">
      <SectionHeading kicker={t('categories.kicker')} title={t('categories.title')}>
        <a className="btn-text" href="#catalogo" onClick={clearFilters}>{t('categories.seeAll')}</a>
      </SectionHeading>
      <div className="chip-row">
        <button className="chip" onClick={() => onFilter({ category: ALL })} type="button" aria-pressed={category === ALL}><span aria-hidden="true"><StoreIcon name="list" size={18} /></span>{t('categories.all')}</button>
        {categories.map((item) => <button className="chip" key={item.id} onClick={() => onFilter({ category: item.id })} type="button" aria-pressed={category === item.id}><span aria-hidden="true"><CategoryIcon value={item.icon || item.name} /></span>{item.name}</button>)}
      </div>
      {categoriesQuery.loading && !categoriesQuery.data && <Skeleton label={t('categories.loading')} className="mt-3"><div className="flex gap-3 overflow-hidden">{[1, 2, 3, 4].map(chip => <SkeletonBlock key={chip} className="h-11 w-32 shrink-0 rounded-full" />)}</div></Skeleton>}
      {categoriesQuery.error && !categoriesQuery.data && <div className="state-note" role="alert"><p>{t('categories.error')}</p><button type="button" onClick={retryCategories}>{t('catalog.retryCategories')}</button></div>}
    </section>

    <section className="page-container scroll-mt-40 py-10 md:py-14" id="catalogo" aria-busy={loading}>
      <SectionHeading kicker={t('catalog.kicker')} title={t('catalog.title')}>
        <div className="flex w-full items-end gap-2 sm:w-auto">
          <label className="flex min-w-0 flex-1 flex-col gap-2 text-sm font-medium">{t('catalog.searchLabel')}<input ref={catalogSearch} className="form-control sm:w-72" onKeyDown={e => { if (e.key === 'Enter') onSubmitSearch() }} value={search} onChange={(e) => onSearchChange(e.target.value)} placeholder={t('catalog.searchPlaceholder')} /></label>
          <Tooltip end text={t('catalog.themeToggle')}><button className="icon-btn" type="button" onClick={() => setDarkMode((value) => !value)} aria-label={t('catalog.themeToggle')}><StoreIcon name={darkMode ? 'sun' : 'moon'} size={20} /></button></Tooltip>
        </div>
      </SectionHeading>
      {filtered && <div className="mb-6 flex flex-wrap items-center gap-3" aria-live="polite">
        <strong className="text-sm">{t('catalog.filters')}</strong>
        {collection && <span className="badge badge-neutral">{t('catalog.collections.' + collection)}</span>}
        {category && <span className="badge badge-neutral">{categories.find(item => item.id === category)?.name}</span>}
        {search.trim() && <span className="badge badge-neutral">{search.trim()}</span>}
        <a className="btn-text" href="#catalogo" onClick={clearFilters}>{t('catalog.clear')}</a>
      </div>}
      {loading && !products && <ProductGridSkeleton label={t('catalog.loading')} />}
      {loading && products && <p role="status" className="mb-4 text-sm text-body">{t('catalog.updating')}</p>}
      {error && !loading && <div className="state-box" role="alert"><strong className="text-text">{products ? t('catalog.refreshErrorTitle') : t('catalog.errorTitle')}</strong><span>{products ? t('catalog.refreshErrorHint') : t('catalog.errorHint')}</span><button className="btn-primary" type="button" onClick={retry}>{t('catalog.retry')}</button><CopyErrorDetails error={error} operation={collection ? 'CollectionProducts' : 'StorefrontProducts'} /></div>}
      {products && <div className={PRODUCT_GRID}>{products.slice(0, PAGE_SIZE).map((product) => <ProductCard key={product.id} product={product} busy={busy} favorite={favoriteIds.includes(product.id)} onAdd={opener => onAdd(product.id, product.store, opener)} onFavorite={() => onFavorite(product.id)} />)}</div>}
      {products && products.length === 0 && <section className="mx-auto grid max-w-xl justify-items-center gap-3 rounded-2xl bg-canvas-softer px-6 py-12 text-center" role="status" aria-labelledby="catalog-empty-title">
        <span className="grid size-14 place-items-center rounded-full bg-canvas text-text" aria-hidden="true">
          <StoreIcon name={filtered ? 'search' : 'package'} size={24} />
        </span>
        <h3 id="catalog-empty-title" className="text-title-small font-bold">{t(filtered ? 'catalog.emptySearchTitle' : 'catalog.emptyCatalogTitle')}</h3>
        <p className="max-w-md text-body">{t(filtered ? 'catalog.emptySearch' : 'catalog.emptyCatalog')}</p>
        {filtered ? <button className="btn-primary mt-2" type="button" onClick={clearAllFilters}>{t('catalog.clear')}</button> : <button className="btn-primary mt-2" type="button" onClick={retry}>{t('catalog.refreshCatalog')}</button>}
      </section>}
      {(page > 1 || !!products?.length) && <nav className="mt-8 flex items-center justify-center gap-4" aria-label={t('catalog.pages')}>
        <button disabled={page === 1} onClick={() => onFilter({ page: String(page - 1) })}>{t('catalog.previous')}</button>
        <span className="text-sm font-medium">{t('catalog.page', { page })}</span>
        <button disabled={(products?.length ?? 0) <= PAGE_SIZE} onClick={() => onFilter({ page: String(page + 1) })}>{t('catalog.next')}</button>
      </nav>}
    </section>

    <section className="bg-canvas-soft" id="portafolios">
      <div className="page-container py-10 md:py-14">
        <SectionHeading kicker={t('portfolios.kicker')} title={t('portfolios.title')}>
          <a className="btn-text" href="#catalogo" onClick={clearFilters}>{t('portfolios.seeAll')}</a>
        </SectionHeading>
        {contentQuery.loading && !content && <Skeleton label={t('storefrontContent.loading')}><div className="grid gap-4 md:grid-cols-2">{[1, 2].map(tile => <SkeletonBlock key={tile} className="aspect-[16/9] rounded-2xl !bg-pressed md:aspect-[2/1]" />)}</div></Skeleton>}
        {content?.portfolios.length === 0 && <EmptyState title={t('storefrontContent.emptyPortfolios')} text={t('storefrontContent.emptyPortfoliosText')}><a className="btn-primary mt-2" href="#catalogo">{t('cart.emptyAction')}</a></EmptyState>}
        <div className="grid gap-4 md:grid-cols-2">{content?.portfolios.map(portfolio => <Link className="group relative flex aspect-[16/9] flex-col justify-end overflow-hidden rounded-2xl bg-band p-6 text-white md:aspect-[2/1]" key={portfolio.id} to={collectionLink(content.collections.find(item => item.id === portfolio.collectionId)?.slug ?? '', portfolio.storeId ?? contentStoreId)}>
          <CatalogImage imageUrl={portfolio.imageUrl} alt={portfolio.imageAlt ?? portfolio.name} className="absolute inset-0 motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.02]" />
          <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-2/3 bg-scrim/55" />
          <strong className="relative text-title-card font-bold">{portfolio.name}</strong>
          {portfolio.description && <small className="relative mt-1 max-w-md text-sm text-white">{portfolio.description}</small>}
        </Link>)}</div>
      </div>
    </section>

    <section id="favoritos" className="page-container py-10 md:py-14" aria-label={t('personal.favorites')}>
      <SectionHeading title={t('personal.favorites')} />
      {favoriteIds.length === 0 && <EmptyState title={t('personal.favoritesEmpty')} text={t('personal.favoritesEmptyText')}><a className="btn-primary mt-2" href="#catalogo">{t('cart.emptyAction')}</a></EmptyState>}
      <div className={PRODUCT_GRID}>{productsForLists.filter(product => favoriteIds.includes(product.id)).map(product => <ProductCard key={product.id} product={product} busy={busy} favorite onAdd={opener => onAdd(product.id, product.store, opener)} onFavorite={() => onFavorite(product.id)} />)}</div>
    </section>

    <DeliveryCard />

    <section className="page-container py-10 md:py-14" id="perfil">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
        <div>
          <span className="section-kicker">{t('personal.kicker')}</span>
          <h2 className="mt-1 text-title-card font-bold md:text-display-section">{t('personal.title')}</h2>
          <p className="mt-3 max-w-lg text-body">{t('personal.text')}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]">
          <a className="card flex flex-col gap-2 hover:bg-canvas-softer" href="#favoritos"><b aria-hidden="true" className="grid size-11 place-items-center rounded-full bg-canvas-soft"><StoreIcon name="heart" size={20} /></b><span className="mt-2 font-medium">{t('personal.favorites')}</span><small className="text-sm text-body">{t('personal.favoritesCount', { count: favoriteIds.length })}</small></a>
          {user && <a className="card flex flex-col gap-2 hover:bg-canvas-softer" href="#listas"><b aria-hidden="true" className="grid size-11 place-items-center rounded-full bg-canvas-soft"><StoreIcon name="list" size={20} /></b><span className="mt-2 font-medium">{t('personal.lists')}</span><small className="text-sm text-body">{t('personal.listsHint')}</small></a>}
          <Link className="card flex flex-col gap-2 hover:bg-canvas-softer" to="/mis-pedidos"><b aria-hidden="true" className="grid size-11 place-items-center rounded-full bg-canvas-soft"><StoreIcon name="package" size={20} /></b><span className="mt-2 font-medium">{t('personal.orders')}</span><small className="text-sm text-body">{t('personal.ordersHint')}</small></Link>
        </div>
      </div>
    </section>
  </div>
}

export default Storefront
