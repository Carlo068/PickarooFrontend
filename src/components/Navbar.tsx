import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { collectionUrl } from '../catalog/collections'
import LanguageSwitch from './LanguageSwitch'

type NavbarProps = {
  cartCount: number | undefined
  signedIn: boolean
  loginPath: string
  onSubmitSearch: () => void
  search: string
  onSearchChange: (value: string) => void
}

const searchExampleKeys = ['navbar.searchExamples.fruits', 'navbar.searchExamples.coffee', 'navbar.searchExamples.week']

function Navbar({ onSubmitSearch, loginPath, cartCount, signedIn, search, onSearchChange }: NavbarProps) {
  const location = useLocation()
  const { t } = useTranslation()
  const [exampleIndex, setExampleIndex] = useState(0)
  const [typedExample, setTypedExample] = useState('')
  const example = t(searchExampleKeys[exampleIndex])

  useEffect(() => {
    const isComplete = typedExample === example
    const timer = window.setTimeout(() => {
      if (isComplete) {
        setTypedExample('')
        setExampleIndex((index) => (index + 1) % searchExampleKeys.length)
      } else if (!example.startsWith(typedExample)) {
        // The language changed mid-typing: restart this example.
        setTypedExample('')
      } else {
        setTypedExample(example.slice(0, typedExample.length + 1))
      }
    }, isComplete ? 1800 : 90)

    return () => window.clearTimeout(timer)
  }, [example, typedExample])

  return (
    <div className="site-header">
      <div className="promo-bar"><span>✦</span> {t('navbar.promo')} <a href="#delivery">{t('navbar.learnMore')}</a><span className="promo-social" aria-label={t('navbar.social')}><a href="#instagram" aria-label="Instagram"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" /></svg></a><a href="#facebook" aria-label="Facebook"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8h3V4h-3c-3.3 0-5 2-5 5v3H6v4h3v4h4v-4h3l1-4h-4V9c0-.7.3-1 1-1Z" /></svg></a><a href="#youtube" aria-label="YouTube"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 8.2a2.8 2.8 0 0 0-2-2C17.2 5.7 12 5.7 12 5.7s-5.2 0-7 .5a2.8 2.8 0 0 0-2 2A29 29 0 0 0 2.5 12 29 29 0 0 0 3 15.8a2.8 2.8 0 0 0 2 2c1.8.5 7 .5 7 .5s5.2 0 7-.5a2.8 2.8 0 0 0 2-2 29 29 0 0 0 .5-3.8 29 29 0 0 0-.5-3.8ZM10 15V9l5 3-5 3Z" /></svg></a></span></div>
      <header className="brand-navbar ecommerce-navbar">
        <a className="brand-logo" href="#home" aria-label={t('navbar.homeLabel')}>
          <img src="/pickaroo-kangaroo.png" alt="" className="brand-mascot" />
          <img src="/pickaroo-wordmark.png" alt="Pickaroo" className="brand-wordmark" />
        </a>
        <form className="header-search" onSubmit={event => { event.preventDefault(); onSubmitSearch() }}><span>⌕</span><div className="search-input-wrap">{!search && <span className="typing-placeholder" aria-hidden="true">{typedExample}<i /> </span>}<input value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder="" aria-label={t('navbar.searchLabel')} /></div><button type="submit">{t('navbar.searchButton')}</button></form>
        <div className="header-actions"><LanguageSwitch /><a className="header-favorites" href="#favoritos" aria-label={t('navbar.favorites')}>♡</a><Link to={signedIn ? '/cuenta' : loginPath} aria-label={signedIn ? t('navbar.me') : t('navbar.login')}>♙</Link><a href={signedIn ? '#carrito' : loginPath} aria-label={cartCount == null ? t('navbar.cart') : t('cart.count', { count: cartCount })} className="cart-action">🛒<b aria-live="polite">{cartCount ?? '…'}</b></a></div>
      </header>
      <nav className="store-nav" aria-label={t('navbar.storeNav')}><a className="categories-link" href="#categorias">☰ &nbsp; {t('navbar.categories')} <span>⌄</span></a><a className="active" href="#home">{t('navbar.home')}</a><a href="#catalogo">{t('navbar.shop')}</a><Link to={collectionUrl(location.search, 'offers')}>{t('navbar.offers')}</Link><a href="#favoritos">{t('navbar.favoritesLink')}</a><a href="#listas">{t('navbar.lists')}</a><Link to={signedIn ? '/cuenta' : loginPath}>{t('navbar.me')}</Link><a href="#delivery">{t('navbar.delivery')}</a></nav>
    </div>
  )
}

export default Navbar
