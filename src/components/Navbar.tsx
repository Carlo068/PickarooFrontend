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

/** Tab of the store navigation: body text, the current one in ink with a brand underline. */
function tabClass(active: boolean) {
  return `inline-flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-1 text-sm font-medium whitespace-nowrap transition-colors ${
    active ? 'border-brand text-text' : 'border-transparent text-body hover:text-text'
  }`
}

function Navbar({ onSubmitSearch, loginPath, cartCount, signedIn, search, onSearchChange }: NavbarProps) {
  const location = useLocation()
  const { t } = useTranslation()
  const activeHash = location.hash || '#home'
  const isOffers = new URLSearchParams(location.search).get('collection') === 'offers'
  return (
    <>
      <div className="bg-band text-white">
        <p className="page-container flex min-h-9 items-center justify-center gap-2 py-1.5 text-center text-xs sm:text-sm">
          <span aria-hidden="true" className="hidden sm:inline-flex"><StoreIcon name="truck" size={16} /></span>
          <span>{t('navbar.promo')}</span>
          <a className="font-medium whitespace-nowrap underline underline-offset-2" href="#delivery">{t('navbar.learnMore')}</a>
        </p>
      </div>
      {/* Only the logo, search and actions bar sticks, so it never takes more than a strip of a phone screen. */}
      <header className="site-header sticky top-0 z-[1000] border-b border-canvas-soft bg-canvas">
        <div className="page-container flex flex-wrap items-center gap-x-3 gap-y-3 py-3 lg:flex-nowrap lg:gap-8 lg:py-4">
          <a className="inline-flex shrink-0 items-center" href="#home" aria-label={t('navbar.homeLabel')}>
            <img src="/pickaroo-wordmark.png" alt="Pickaroo" className="h-7 w-28 object-contain object-left sm:h-9 sm:w-36" width="144" height="36" />
          </a>
          <form className="order-3 flex h-12 min-w-0 basis-full items-center gap-2 rounded-full bg-canvas-soft pr-1 pl-4 lg:order-2 lg:mx-auto lg:max-w-xl lg:flex-1 lg:basis-auto" role="search" onSubmit={event => { event.preventDefault(); onSubmitSearch() }}>
            <span aria-hidden="true" className="text-body"><StoreIcon name="search" size={20} /></span>
            <input className="h-full min-w-0 flex-1 bg-transparent text-base text-text outline-none placeholder:text-body" value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder={t(searchExampleKey)} aria-label={t('navbar.searchLabel')} />
            <button className="btn-primary min-h-10 px-4 py-2 text-sm" type="submit">{t('navbar.searchButton')}</button>
          </form>
          <div className="order-2 ml-auto flex shrink-0 items-center gap-2 lg:order-3 lg:ml-0 lg:gap-3">
            <LanguageSwitch />
            <a className="icon-btn header-favorites hidden sm:inline-grid" href="#favoritos" aria-label={t('navbar.favorites')}><StoreIcon name="heart" size={20} /></a>
            <Link className="icon-btn" to={signedIn ? '/cuenta' : loginPath} aria-label={signedIn ? t('navbar.profile') : t('navbar.login')}><StoreIcon name="user" size={20} /></Link>
            <a href={signedIn ? '#carrito' : loginPath} aria-label={cartCount == null ? t('navbar.cart') : t('cart.count', { count: cartCount })} className="cart-action btn-primary min-h-11 gap-2 px-4 py-2">
              <StoreIcon name="shopping-cart" size={20} />
              <b aria-live="polite" className="font-medium">{cartCount ?? '…'}</b>
            </a>
          </div>
        </div>
      </header>
      <div className="border-b border-canvas-soft">
        <nav className="page-container flex gap-6 overflow-x-auto [scrollbar-width:none]" aria-label={t('navbar.storeNav')}>
          <a className={tabClass(activeHash === '#categorias')} href="#categorias" aria-current={activeHash === '#categorias' ? 'page' : undefined}><StoreIcon name="menu" size={18} /> {t('navbar.categories')}</a>
          <a className={tabClass(activeHash === '#home')} href="#home" aria-current={activeHash === '#home' ? 'page' : undefined}>{t('navbar.home')}</a>
          <a className={tabClass(!isOffers && activeHash === '#catalogo')} href="#catalogo" aria-current={!isOffers && activeHash === '#catalogo' ? 'page' : undefined}>{t('navbar.shop')}</a>
          <Link className={tabClass(isOffers)} to={collectionUrl(location.search, 'offers')} aria-current={isOffers ? 'page' : undefined}>{t('navbar.offers')}</Link>
          <a className={tabClass(activeHash === '#favoritos')} href="#favoritos" aria-current={activeHash === '#favoritos' ? 'page' : undefined}>{t('navbar.favoritesLink')}</a>
          <a className={tabClass(activeHash === '#listas')} href={signedIn ? '#listas' : loginPath} aria-current={signedIn && activeHash === '#listas' ? 'page' : undefined}>{t('navbar.lists')}</a>
          <Link className={tabClass(location.pathname === '/cuenta')} to={signedIn ? '/cuenta' : loginPath} aria-current={location.pathname === '/cuenta' ? 'page' : undefined}>{t('navbar.profile')}</Link>
          <a className={tabClass(activeHash === '#delivery')} href="#delivery" aria-current={activeHash === '#delivery' ? 'page' : undefined}>{t('navbar.delivery')}</a>
        </nav>
      </div>
    </>
  )
}

export default Navbar
