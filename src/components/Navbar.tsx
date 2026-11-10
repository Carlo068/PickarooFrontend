import { useEffect, useState } from 'react'

type NavbarProps = {
  search: string
  onSearchChange: (value: string) => void
}

const searchExamples = ['frutas frescas', 'café premium', 'productos para la semana']

function Navbar({ search, onSearchChange }: NavbarProps) {
  const [exampleIndex, setExampleIndex] = useState(0)
  const [typedExample, setTypedExample] = useState('')

  useEffect(() => {
    const example = searchExamples[exampleIndex]
    const isComplete = typedExample === example
    const timer = window.setTimeout(() => {
      if (isComplete) {
        setTypedExample('')
        setExampleIndex((index) => (index + 1) % searchExamples.length)
      } else {
        setTypedExample(example.slice(0, typedExample.length + 1))
      }
    }, isComplete ? 1800 : 90)

    return () => window.clearTimeout(timer)
  }, [exampleIndex, typedExample])

  return (
    <div className="site-header">
      <div className="promo-bar"><span>✦</span> Envío gratis en pedidos mayores a $499 <a href="#delivery">Conoce más</a><span className="promo-social" aria-label="Redes sociales"><a href="#instagram" aria-label="Instagram"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" /></svg></a><a href="#facebook" aria-label="Facebook"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8h3V4h-3c-3.3 0-5 2-5 5v3H6v4h3v4h4v-4h3l1-4h-4V9c0-.7.3-1 1-1Z" /></svg></a><a href="#youtube" aria-label="YouTube"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 8.2a2.8 2.8 0 0 0-2-2C17.2 5.7 12 5.7 12 5.7s-5.2 0-7 .5a2.8 2.8 0 0 0-2 2A29 29 0 0 0 2.5 12 29 29 0 0 0 3 15.8a2.8 2.8 0 0 0 2 2c1.8.5 7 .5 7 .5s5.2 0 7-.5a2.8 2.8 0 0 0 2-2 29 29 0 0 0 .5-3.8 29 29 0 0 0-.5-3.8ZM10 15V9l5 3-5 3Z" /></svg></a></span></div>
      <header className="brand-navbar ecommerce-navbar">
      <a className="brand-logo" href="#home" aria-label="Pickaroo inicio">
        <img src="/pickaroo-kangaroo.png" alt="" className="brand-mascot" />
        <img src="/pickaroo-wordmark.png" alt="Pickaroo" className="brand-wordmark" />
      </a>
      <div className="header-search"><span>⌕</span><div className="search-input-wrap">{!search && <span className="typing-placeholder">{typedExample}<i aria-hidden="true" /> </span>}<input value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder="" aria-label="Buscar productos" /></div><button type="button" onClick={() => document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' })}>Buscar</button></div>
      <div className="header-actions"><a href="#favoritos" aria-label="Favoritos">♡</a><a href="#perfil" aria-label="Perfil">♙</a><a href="#carrito" aria-label="Carrito" className="cart-action">🛒<b>0</b></a></div>
      </header>
      <nav className="store-nav" aria-label="Navegación de tienda"><a className="categories-link" href="#categorias">☰ &nbsp; CATEGORÍAS <span>⌄</span></a><a className="active" href="#home">INICIO</a><a href="#catalogo">TIENDA</a><a href="#ofertas">OFERTAS</a><a href="#favoritos">FAVORITOS</a><a href="#listas">MIS LISTAS</a><a href="#perfil">YO</a><a href="#delivery">ENTREGA</a></nav>
    </div>
  )
}

export default Navbar
