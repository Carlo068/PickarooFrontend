import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { collectionUrl } from '../catalog/collections'
import LanguageSwitch from './LanguageSwitch'
import { StoreIcon } from './StoreIcon'

type NavbarProps = {
  cartCount: number | undefined
  signedIn: boolean
  loginPath: string
  onSubmitSearch: () => void
  search: string
  onSearchChange: (value: string) => void
}

const searchExampleKey = 'navbar.searchExamples.fruits'

function Navbar({ onSubmitSearch, loginPath, cartCount, signedIn, search, onSearchChange }: NavbarProps) {
  const location = useLocation()
  const { t } = useTranslation()
  const activeHash = location.hash || '#home'
  const isOffers = new URLSearchParams(location.search).get('collection') === 'offers'
  return (
    <div className="site-header">
      <div className="promo-bar"><span aria-hidden="true"><StoreIcon name="sparkles" size={16} /></span> {t('navbar.promo')} <a href="#delivery">{t('navbar.learnMore')}</a></div>
      <header className="brand-navbar ecommerce-navbar">
        <a className="brand-logo" href="#home" aria-label={t('navbar.homeLabel')}>
          <img src="/pickaroo-wordmark.png" alt="Pickaroo" className="brand-wordmark" width="144" height="36" />
        </a>
        <form className="header-search" role="search" onSubmit={event => { event.preventDefault(); onSubmitSearch() }}><span aria-hidden="true"><StoreIcon name="search" size={18} /></span><div className="search-input-wrap"><input value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder={t(searchExampleKey)} aria-label={t('navbar.searchLabel')} /></div><button type="submit">{t('navbar.searchButton')}</button></form>
        <div className="header-actions"><LanguageSwitch /><a className="header-favorites" href="#favoritos" aria-label={t('navbar.favorites')}><StoreIcon name="heart" size={19} /></a><Link to={signedIn ? '/cuenta' : loginPath} aria-label={signedIn ? t('navbar.profile') : t('navbar.login')}><StoreIcon name="user" size={19} /></Link><a href={signedIn ? '#carrito' : loginPath} aria-label={cartCount == null ? t('navbar.cart') : t('cart.count', { count: cartCount })} className="cart-action"><StoreIcon name="shopping-cart" size={19} /><b aria-live="polite">{cartCount ?? '…'}</b></a></div>
      </header>
      <nav className="store-nav" aria-label={t('navbar.storeNav')}>
        <a className={`categories-link ${activeHash === '#categorias' ? 'active' : ''}`} href="#categorias" aria-current={activeHash === '#categorias' ? 'page' : undefined}><StoreIcon name="menu" size={18} /> {t('navbar.categories')} <StoreIcon name="chevron-down" size={16} /></a>
        <a className={activeHash === '#home' ? 'active' : ''} href="#home" aria-current={activeHash === '#home' ? 'page' : undefined}>{t('navbar.home')}</a>
        <a className={!isOffers && activeHash === '#catalogo' ? 'active' : ''} href="#catalogo" aria-current={!isOffers && activeHash === '#catalogo' ? 'page' : undefined}>{t('navbar.shop')}</a>
        <Link className={isOffers ? 'active' : ''} to={collectionUrl(location.search, 'offers')} aria-current={isOffers ? 'page' : undefined}>{t('navbar.offers')}</Link>
        <a className={activeHash === '#favoritos' ? 'active' : ''} href="#favoritos" aria-current={activeHash === '#favoritos' ? 'page' : undefined}>{t('navbar.favoritesLink')}</a>
        <a className={activeHash === '#listas' ? 'active' : ''} href={signedIn ? '#listas' : loginPath} aria-current={signedIn && activeHash === '#listas' ? 'page' : undefined}>{t('navbar.lists')}</a>
        <Link to={signedIn ? '/cuenta' : loginPath} aria-current={location.pathname === '/cuenta' ? 'page' : undefined}>{t('navbar.profile')}</Link>
        <a className={activeHash === '#delivery' ? 'active' : ''} href="#delivery" aria-current={activeHash === '#delivery' ? 'page' : undefined}>{t('navbar.delivery')}</a>
      </nav>
    </div>
  )
}

export default Navbar
