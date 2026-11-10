import { useEffect, useMemo, useState } from 'react'
import { queryGraphQL } from '../services/api'

type Product = { id: string; name: string; price: number; category: string; image: string; stock: number; discount?: number }
type Character = { name: string; image: string }
type Banner = { eyebrow: string; title: string; description: string; action: string; theme: string }

const products: Product[] = [
  { id: '1', name: 'Manzanas Rojas', price: 3.49, category: 'Frutas', image: 'https://images.unsplash.com/photo-1568702846914-96b305d2aaeb?w=700&h=520&fit=crop', stock: 90, discount: 10 },
  { id: '2', name: 'Pan Integral', price: 3.5, category: 'Panadería', image: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=700&h=520&fit=crop', stock: 50 },
  { id: '3', name: 'Leche Entera', price: 1.99, category: 'Lácteos', image: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=700&h=520&fit=crop', stock: 200, discount: 15 },
  { id: '4', name: 'Café Premium', price: 8.99, category: 'Bebidas', image: 'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=700&h=520&fit=crop', stock: 55 },
  { id: '5', name: 'Yogurt Natural', price: 4.5, category: 'Lácteos', image: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=700&h=520&fit=crop', stock: 3 },
  { id: '6', name: 'Pasta Italiana', price: 2.25, category: 'Despensa', image: 'https://images.unsplash.com/photo-1551462147-37e10abaa4e1?w=700&h=520&fit=crop', stock: 150, discount: 30 },
]

const banners: Banner[] = [
  { eyebrow: 'LO MEJOR DE TU DÍA', title: 'Compra más.\nDisfruta más.', description: 'Un portafolio seleccionado para hacer tu vida más fácil.', action: 'Explorar ahora', theme: 'banner-orange' },
  { eyebrow: 'SEMANA FRESCA', title: 'Frescura\nesencial.', description: 'Frutas, lácteos y favoritos para llenar tu semana.', action: 'Ver frescos', theme: 'banner-green' },
  { eyebrow: 'PICKAROO EN CASA', title: 'Tu despensa,\nresuelta.', description: 'Todo lo que necesitas, en un solo pedido.', action: 'Armar mi despensa', theme: 'banner-cream' },
  { eyebrow: 'OFERTAS PICKAROO', title: 'Más valor\nen cada compra.', description: 'Aprovecha descuentos seleccionados por tiempo limitado.', action: 'Ver ofertas', theme: 'banner-coral' },
  { eyebrow: 'ENTREGA A TU RITMO', title: 'Domicilio o\npickup.', description: 'Elige cómo recibir tus productos y nosotros hacemos el resto.', action: 'Elegir entrega', theme: 'banner-amber' },
]

function DeliveryCard() {
  const [mode, setMode] = useState<'delivery' | 'pickup'>('delivery')
  return <section className="delivery-card" id="delivery"><div><span className="section-kicker">ELIGE CÓMO RECIBIRLO</span><h2>{mode === 'delivery' ? 'Tu súper, directo a tu puerta.' : 'Recoge tu pedido cuando quieras.'}</h2><p>{mode === 'delivery' ? 'Entrega rápida, seguimiento en tiempo real y cero complicaciones.' : 'Preparamos tu pedido y lo dejamos listo en tu Pickaroo más cercano.'}</p><button className="btn btn-brand" type="button">{mode === 'delivery' ? 'Ver opciones de entrega' : 'Elegir punto de pickup'} <span>→</span></button></div><div className="delivery-switch"><button className={mode === 'delivery' ? 'selected' : ''} onClick={() => setMode('delivery')} type="button">🚲<b>Domicilio</b><small>Desde $39</small></button><button className={mode === 'pickup' ? 'selected' : ''} onClick={() => setMode('pickup')} type="button">📍<b>Pickup</b><small>Gratis</small></button></div></section>
}

function ProductCard({ product, onAdd, onFavorite }: { product: Product; onAdd: () => void; onFavorite: () => void }) {
  const price = product.discount ? product.price * (1 - product.discount / 100) : product.price
  return <article className="shop-card"><div className="shop-image-wrap">{product.discount && <span className="sale-badge">-{product.discount}%</span>}<button className="product-favorite" type="button" onClick={onFavorite} aria-label="Agregar a favoritos">♡</button><img src={product.image} alt={product.name} /></div><div className="shop-card-body"><div className="product-heading"><h3>{product.name}</h3><button className="add-button" type="button" onClick={onAdd} aria-label={`Agregar ${product.name} al carrito`}>+</button></div><div className="product-meta"><div><strong>${price.toFixed(2)}</strong>{product.discount && <del>${product.price.toFixed(2)}</del>}</div><small className={product.stock < 10 ? 'low-stock' : ''}>{product.stock} disponibles</small></div></div></article>
}

function GraphQLSpotlight() {
  const [character, setCharacter] = useState<Character | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    const loadCharacter = async () => {
      setLoading(true)
      setError('')

      await new Promise((resolve) => window.setTimeout(resolve, 1500))

      try {
        const result = await queryGraphQL<{ character: Character }>('query { character(id: 1) { name image } }')
        if (!cancelled) setCharacter(result.character)
      } catch {
        if (!cancelled) setError('No pudimos cargar esta experiencia. Intenta nuevamente.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void loadCharacter()
    return () => { cancelled = true }
  }, [])

  return <div className="graphql-note" role="status">
    {loading && <><span className="spinner-border spinner-border-sm" aria-hidden="true" /> <span>Cargando experiencia Pickaroo...</span></>}
    {!loading && error && <span className="graphql-error">{error}</span>}
    {!loading && !error && character && <><img src={character.image} alt="" /><span>Pickaroo también funciona con tus datos en tiempo real · <b>{character.name}</b> nos acompaña hoy</span></>}
  </div>
}

type MainContentProps = {
  search: string
  onSearchChange: (value: string) => void
}

function MainContent({ search, onSearchChange }: MainContentProps) {
  const [category, setCategory] = useState('Todas')
  const [darkMode, setDarkMode] = useState(false)
  const [cartItems, setCartItems] = useState(0)
  const [favorites, setFavorites] = useState<string[]>([])
  const [bannerIndex, setBannerIndex] = useState(0)
  const categories = ['Todas', ...new Set(products.map((product) => product.category))]
  const banner = banners[bannerIndex]
  useEffect(() => {
    document.title = 'Pickaroo | Tu tienda, a tu ritmo'
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light'
    return () => {
      delete document.documentElement.dataset.theme
    }
  }, [darkMode])
  useEffect(() => {
    const timer = window.setInterval(() => {
      setBannerIndex((current) => (current + 1) % banners.length)
    }, 5000)

    return () => window.clearInterval(timer)
  }, [])
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return products.filter((product) =>
      (category === 'Todas' || product.category === category) &&
      [product.name, product.category].some((value) => value.toLowerCase().includes(term)),
    )
  }, [category, search])

  return <div className={darkMode ? 'storefront dark-mode' : 'storefront'}>
    <div className="container-xl storefront-inner">
      <section className={`rotating-banner ${banner.theme}`} aria-label="Promociones Pickaroo"><div className="banner-content"><span>{banner.eyebrow}</span><h1>{banner.title.split('\n').map((line) => <span key={line}>{line}<br /></span>)}</h1><p>{banner.description}</p><a className="btn btn-brand" href="#catalogo">{banner.action} <span>→</span></a></div><img src="/pickaroo-kangaroo.png" alt="Canguro Pickaroo" /><button className="banner-arrow banner-prev" type="button" onClick={() => setBannerIndex((bannerIndex - 1 + banners.length) % banners.length)} aria-label="Banner anterior">‹</button><button className="banner-arrow banner-next" type="button" onClick={() => setBannerIndex((bannerIndex + 1) % banners.length)} aria-label="Banner siguiente">›</button><div className="banner-dots">{banners.map((item, index) => <button className={index === bannerIndex ? 'active' : ''} key={item.eyebrow} type="button" onClick={() => setBannerIndex(index)} aria-label={`Ir al banner ${index + 1}`} />)}</div></section>
      <section className="portfolio-section" id="portafolios"><div className="section-heading"><div><span className="section-kicker">PORTAFOLIOS PICKAROO</span><h2>Compra por momento</h2></div><a href="#catalogo">Ver todos →</a></div><div className="portfolio-grid"><a className="portfolio-card portfolio-fresh" href="#catalogo"><span>PARA TU SEMANA</span><strong>Frescura<br />esencial</strong><small>Frutas, lácteos y más →</small></a><a className="portfolio-card portfolio-pantry" href="#catalogo"><span>PARA TU DESPENSA</span><strong>Favoritos<br />de siempre</strong><small>Todo listo en casa →</small></a><a className="portfolio-card portfolio-coffee" href="#catalogo"><span>PARA DISFRUTAR</span><strong>Un momento<br />para ti</strong><small>Café y consentidos →</small></a></div></section>
      <section className="category-section" id="categorias"><div className="section-heading"><div><span className="section-kicker">EXPLORA PICKAROO</span><h2>Compra por categoría</h2></div><a href="#catalogo">Ver todo →</a></div><div className="category-pills">{categories.map((item, index) => <button className={category === item ? 'active' : ''} key={item} onClick={() => setCategory(item)} type="button"><span>{['✦', '🍎', '🥖', '🥛', '☕', '🍝'][index % 6]}</span>{item}</button>)}</div></section>
    <section className="products-section" id="catalogo"><div className="section-heading"><div><span className="section-kicker">SELECCIÓN PICKAROO</span><h2>Nuevos favoritos</h2></div><div className="section-tools"><input value={search} onChange={(e) => onSearchChange(e.target.value)} placeholder="Buscar en catálogo..." aria-label="Buscar en catálogo" /><button type="button" onClick={() => setDarkMode((value) => !value)}>{darkMode ? '☀️' : '◐'}</button></div></div><div className="row g-4">{filtered.map((product) => <div className="col-12 col-md-6 col-lg-4" key={product.id}><ProductCard product={product} onAdd={() => setCartItems((items) => items + 1)} onFavorite={() => setFavorites((items) => items.includes(product.id) ? items.filter((id) => id !== product.id) : [...items, product.id])} /></div>)}</div>{filtered.length === 0 && <p className="empty-state">No encontramos productos con esa búsqueda.</p>}</section>
      <DeliveryCard />
      <section className="personal-section" id="perfil"><div><span className="section-kicker">TU PICKAROO</span><h2>Todo en un mismo lugar.</h2><p>Guarda favoritos, crea listas para tu semana y revisa tus pedidos desde tu perfil.</p></div><div className="personal-actions"><a href="#favoritos"><b>♡</b><span>Favoritos</span><small>{favorites.length} guardados</small></a><a href="#listas"><b>☷</b><span>Mis listas</span><small>Organiza tu compra</small></a><a href="#pedidos"><b>⌁</b><span>Mis pedidos</span><small>Consulta tu historial</small></a></div></section>
      <GraphQLSpotlight /><div className="cart-toast" id="carrito">🛒 <b>{cartItems}</b> productos agregados</div>
    </div>
  </div>
}

export default MainContent
