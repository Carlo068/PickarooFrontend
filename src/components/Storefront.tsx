import { useQuery } from '@apollo/client/react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { categoryEmoji } from '../categoryIcon'
import { formatMoney } from '../format'
import { CategoriesQuery, ProductsQuery } from '../graphql/operations'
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
  imageUrl?: string | null
  category: { id: string; name: string }
}

function Lines({ text }: { text: string }) {
  return <>{text.split('\n').map((line, index) => <span key={index}>{line}<br /></span>)}</>
}

function DeliveryCard() {
  const { t } = useTranslation()
  const [mode, setMode] = useState<'delivery' | 'pickup'>('delivery')
  return <section className="delivery-card" id="delivery"><div><span className="section-kicker">{t('deliveryCard.kicker')}</span><h2>{mode === 'delivery' ? t('deliveryCard.deliveryTitle') : t('deliveryCard.pickupTitle')}</h2><p>{mode === 'delivery' ? t('deliveryCard.deliveryText') : t('deliveryCard.pickupText')}</p><button className="btn-brand" type="button">{mode === 'delivery' ? t('deliveryCard.deliveryAction') : t('deliveryCard.pickupAction')} <span>→</span></button></div><div className="delivery-switch"><button className={mode === 'delivery' ? 'selected' : ''} onClick={() => setMode('delivery')} type="button" aria-label={t('deliveryCard.deliveryOption')}>🚲<b>{t('deliveryCard.deliveryOption')}</b><small>{t('deliveryCard.deliveryPrice')}</small></button><button className={mode === 'pickup' ? 'selected' : ''} onClick={() => setMode('pickup')} type="button" aria-label={t('deliveryCard.pickupOption')}>📍<b>{t('deliveryCard.pickupOption')}</b><small>{t('deliveryCard.pickupPrice')}</small></button></div></section>
}

function ProductCard({ product, onAdd, onFavorite }: { product: CatalogProduct; onAdd: () => void; onFavorite: () => void }) {
  const { t, i18n } = useTranslation()
  const discount = Math.round(product.activeDiscountPercent)
  const hasDiscount = discount > 0
  return (
    <article className="shop-card">
      <div className="shop-image-wrap">
        {hasDiscount && <span className="sale-badge">-{discount}%</span>}
        <button className="product-favorite" type="button" onClick={onFavorite} aria-label={t('product.addToFavorites')}>♡</button>
        {product.imageUrl
          ? <img src={product.imageUrl} alt={product.name} loading="lazy" />
          : <div className="product-placeholder" role="img" aria-label={t('product.noImage')}>🛒</div>}
      </div>
      <div className="shop-card-body">
        <div className="product-heading"><h3>{product.name}</h3><button className="add-button" type="button" onClick={onAdd} aria-label={t('product.addToCart', { name: product.name })}>+</button></div>
        <div className="product-meta">
          <div><strong>{formatMoney(product.effectivePrice, i18n.language)}</strong>{hasDiscount && <del>{formatMoney(product.price, i18n.language)}</del>}</div>
          <small className={product.stock < 10 ? 'low-stock' : ''}>{t('product.inStock', { count: product.stock })}</small>
        </div>
      </div>
    </article>
  )
}

type StorefrontProps = {
  search: string
  onSearchChange: (value: string) => void
}

function Storefront({ search, onSearchChange }: StorefrontProps) {
  const { t } = useTranslation()
  useDocumentTitle('meta.title')
  const [category, setCategory] = useState(ALL)
  const [darkMode, setDarkMode] = useState(false)
  const [cartItems, setCartItems] = useState(0)
  const [favorites, setFavorites] = useState<string[]>([])
  const [bannerIndex, setBannerIndex] = useState(0)

  const categoriesQuery = useQuery(CategoriesQuery, { notifyOnNetworkStatusChange: true })
  const productsQuery = useQuery(ProductsQuery, { notifyOnNetworkStatusChange: true })
  const categories = useMemo(
    () => [...(categoriesQuery.data?.categories ?? [])].sort((a, b) => a.sortOrder - b.sortOrder),
    [categoriesQuery.data],
  )
  const products = productsQuery.data?.products

  const banner = bannerKeys[bannerIndex]

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light'
    return () => {
      delete document.documentElement.dataset.theme
    }
  }, [darkMode])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setBannerIndex((current) => (current + 1) % bannerKeys.length)
    }, 5000)
    return () => window.clearInterval(timer)
  }, [])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return (products ?? []).filter((product) =>
      (category === ALL || product.category.id === category) &&
      [product.name, product.category.name].some((value) => value.toLowerCase().includes(term)),
    )
  }, [products, category, search])

  const retry = () => {
    void categoriesQuery.refetch().catch(() => undefined)
    void productsQuery.refetch().catch(() => undefined)
  }

  return <div className={darkMode ? 'storefront dark-mode' : 'storefront'}>
    <div className="storefront-inner">
      <section className={`rotating-banner ${banner.theme}`} aria-label={t('banners.ariaLabel')}><div className="banner-content"><span>{t(`banners.${banner.key}.eyebrow`)}</span><h1><Lines text={t(`banners.${banner.key}.title`)} /></h1><p>{t(`banners.${banner.key}.description`)}</p><a className="btn-brand" href="#catalogo">{t(`banners.${banner.key}.action`)} <span>→</span></a></div><img src="/pickaroo-kangaroo.png" alt={t('banners.mascotAlt')} /><button className="banner-arrow banner-prev" type="button" onClick={() => setBannerIndex((bannerIndex - 1 + bannerKeys.length) % bannerKeys.length)} aria-label={t('banners.previous')}>‹</button><button className="banner-arrow banner-next" type="button" onClick={() => setBannerIndex((bannerIndex + 1) % bannerKeys.length)} aria-label={t('banners.next')}>›</button><div className="banner-dots">{bannerKeys.map((item, index) => <button className={index === bannerIndex ? 'active' : ''} key={item.key} type="button" onClick={() => setBannerIndex(index)} aria-label={t('banners.goTo', { number: index + 1 })} />)}</div></section>
      <section className="portfolio-section" id="portafolios"><div className="section-heading"><div><span className="section-kicker">{t('portfolios.kicker')}</span><h2>{t('portfolios.title')}</h2></div><a href="#catalogo">{t('portfolios.seeAll')}</a></div><div className="portfolio-grid"><a className="portfolio-card portfolio-fresh" href="#catalogo"><span>{t('portfolios.weekKicker')}</span><strong><Lines text={t('portfolios.weekTitle')} /></strong><small>{t('portfolios.weekAction')}</small></a><a className="portfolio-card portfolio-pantry" href="#catalogo"><span>{t('portfolios.pantryKicker')}</span><strong><Lines text={t('portfolios.pantryTitle')} /></strong><small>{t('portfolios.pantryAction')}</small></a><a className="portfolio-card portfolio-coffee" href="#catalogo"><span>{t('portfolios.enjoyKicker')}</span><strong><Lines text={t('portfolios.enjoyTitle')} /></strong><small>{t('portfolios.enjoyAction')}</small></a></div></section>
      <section className="category-section" id="categorias"><div className="section-heading"><div><span className="section-kicker">{t('categories.kicker')}</span><h2>{t('categories.title')}</h2></div><a href="#catalogo">{t('categories.seeAll')}</a></div>
        <div className="category-pills">
          <button className={category === ALL ? 'active' : ''} onClick={() => setCategory(ALL)} type="button"><span aria-hidden="true">✦</span>{t('categories.all')}</button>
          {categories.map((item) => <button className={category === item.id ? 'active' : ''} key={item.id} onClick={() => setCategory(item.id)} type="button"><span aria-hidden="true">{categoryEmoji(item.icon)}</span>{item.name}</button>)}
        </div>
        {categoriesQuery.loading && !categoriesQuery.data && <p className="state-note" role="status">{t('categories.loading')}</p>}
        {categoriesQuery.error && !categoriesQuery.data && <p className="state-note" role="alert">{t('categories.error')}</p>}
      </section>
      <section className="products-section" id="catalogo"><div className="section-heading"><div><span className="section-kicker">{t('catalog.kicker')}</span><h2>{t('catalog.title')}</h2></div><div className="section-tools"><input value={search} onChange={(e) => onSearchChange(e.target.value)} placeholder={t('catalog.searchPlaceholder')} aria-label={t('catalog.searchLabel')} /><button type="button" onClick={() => setDarkMode((value) => !value)} aria-label={t('catalog.themeToggle')}>{darkMode ? '☀️' : '◐'}</button></div></div>
        {productsQuery.loading && !products && <div className="state-box" role="status"><span className="spinner" aria-hidden="true" /><span>{t('catalog.loading')}</span></div>}
        {productsQuery.error && !products && !productsQuery.loading && <div className="state-box" role="alert"><strong>{t('catalog.errorTitle')}</strong><span>{t('catalog.errorHint')}</span><button className="btn-brand" type="button" onClick={retry}>{t('catalog.retry')}</button></div>}
        {products && <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">{filtered.map((product) => <ProductCard key={product.id} product={product} onAdd={() => setCartItems((items) => items + 1)} onFavorite={() => setFavorites((items) => items.includes(product.id) ? items.filter((id) => id !== product.id) : [...items, product.id])} />)}</div>}
        {products && filtered.length === 0 && <p className="empty-state state-note">{products.length === 0 ? t('catalog.emptyCatalog') : t('catalog.emptySearch')}</p>}
      </section>
      <DeliveryCard />
      <section className="personal-section" id="perfil"><div><span className="section-kicker">{t('personal.kicker')}</span><h2>{t('personal.title')}</h2><p>{t('personal.text')}</p></div><div className="personal-actions"><a href="#favoritos"><b>♡</b><span>{t('personal.favorites')}</span><small>{t('personal.favoritesCount', { count: favorites.length })}</small></a><a href="#listas"><b>☷</b><span>{t('personal.lists')}</span><small>{t('personal.listsHint')}</small></a><a href="#pedidos"><b>⌁</b><span>{t('personal.orders')}</span><small>{t('personal.ordersHint')}</small></a></div></section>
      <div className="cart-toast" id="carrito">🛒 <b>{cartItems}</b> {t('cartToast.text')}</div>
    </div>
  </div>
}

export default Storefront
