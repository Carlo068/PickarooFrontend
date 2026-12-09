import { useEffect, useId, useRef, useState } from 'react'
import type { ComponentProps, MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { cartPath, storeSearch } from '../cart/cartPath'
import { collectionUrl } from '../catalog/collections'
import { useMediaQuery } from '../dashboard/orders/useMediaQuery'
import LanguageSwitch from './LanguageSwitch'
import { StoreIcon } from './StoreIcon'
import { Tooltip } from './Tooltip'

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
  return `inline-flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-1 text-sm font-medium whitespace-nowrap ${
    active ? 'border-brand text-text' : 'border-transparent text-body hover:text-text'
  }`
}

/** The same link in the menu of a phone. */
function menuItemClass(active: boolean) {
  return `flex min-h-11 items-center gap-2 rounded-lg px-3 font-medium ${active ? 'bg-brand text-on-brand' : 'hover:bg-canvas-soft'}`
}

/** Link to a section of the storefront: an anchor there, a navigation from any other page (the cart). */
function SectionLink({ hash, ...props }: { hash: string } & Omit<ComponentProps<'a'>, 'href'>) {
  const location = useLocation()
  if (location.pathname === '/') return <a href={hash} {...props} />
  return <Link to={{ pathname: '/', search: storeSearch(location.search), hash }} {...props} />
}

function Navbar({ onSubmitSearch, loginPath, cartCount, signedIn, search, onSearchChange }: NavbarProps) {
  const location = useLocation()
  const { t } = useTranslation()
  const activeHash = location.pathname === '/' ? location.hash || '#home' : ''
  const cart = cartPath(location.search)
  const isOffers = new URLSearchParams(location.search).get('collection') === 'offers'
  const wide = useMediaQuery('(min-width: 48rem)')
  const menuId = useId()
  const menuButton = useRef<HTMLButtonElement>(null)
  // The page the menu was opened on: going to another one closes it.
  const [menuAt, setMenuAt] = useState<string>()
  const menuOpen = !wide && menuAt === location.key

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMenuAt(undefined)
      menuButton.current?.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  function onMenuClick(event: MouseEvent<HTMLElement>) {
    if ((event.target as HTMLElement).closest('a')) setMenuAt(undefined)
  }

  const linkClass = wide ? tabClass : menuItemClass
  const links = <>
    <SectionLink className={linkClass(activeHash === '#categorias')} hash="#categorias" aria-current={activeHash === '#categorias' ? 'page' : undefined}>{wide && <StoreIcon name="menu" size={18} />} {t('navbar.categories')}</SectionLink>
    <SectionLink className={linkClass(activeHash === '#home')} hash="#home" aria-current={activeHash === '#home' ? 'page' : undefined}>{t('navbar.home')}</SectionLink>
    <SectionLink className={linkClass(!isOffers && activeHash === '#catalogo')} hash="#catalogo" aria-current={!isOffers && activeHash === '#catalogo' ? 'page' : undefined}>{t('navbar.shop')}</SectionLink>
    <Link className={linkClass(isOffers)} to={collectionUrl(location.search, 'offers')} aria-current={isOffers ? 'page' : undefined}>{t('navbar.offers')}</Link>
    <SectionLink className={linkClass(activeHash === '#favoritos')} hash="#favoritos" aria-current={activeHash === '#favoritos' ? 'page' : undefined}>{t('navbar.favoritesLink')}</SectionLink>
    {signedIn
      ? <SectionLink className={linkClass(activeHash === '#listas')} hash="#listas" aria-current={activeHash === '#listas' ? 'page' : undefined}>{t('navbar.lists')}</SectionLink>
      : <a className={linkClass(activeHash === '#listas')} href={loginPath}>{t('navbar.lists')}</a>}
    <Link className={linkClass(location.pathname === '/cuenta')} to={signedIn ? '/cuenta' : loginPath} aria-current={location.pathname === '/cuenta' ? 'page' : undefined}>{t('navbar.profile')}</Link>
    <SectionLink className={linkClass(activeHash === '#delivery')} hash="#delivery" aria-current={activeHash === '#delivery' ? 'page' : undefined}>{t('navbar.delivery')}</SectionLink>
  </>
  const accountLabel = signedIn ? t('navbar.profile') : t('navbar.login')
  return (
    <>
      <div className="bg-band text-white">
        <p className="page-container flex min-h-11 items-center justify-center gap-2 text-center text-xs sm:text-sm">
          <span aria-hidden="true" className="hidden sm:inline-flex"><StoreIcon name="truck" size={16} /></span>
          <span>{t('navbar.promo')}</span>
          <SectionLink className="inline-flex min-h-11 items-center font-medium whitespace-nowrap underline underline-offset-2" hash="#delivery">{t('navbar.learnMore')}</SectionLink>
        </p>
      </div>
      {/* Only the logo, search and actions bar sticks, so it never takes more than a strip of a phone screen. */}
      <header className="site-header sticky top-0 z-[1000] border-b border-canvas-soft bg-canvas">
        <div className="page-container flex flex-wrap items-center gap-x-3 gap-y-3 py-3 lg:flex-nowrap lg:gap-8 lg:py-4">
          {!wide && <>
            <Tooltip below text={t('navbar.menu')}>
              <button ref={menuButton} className="icon-btn" type="button" aria-label={t('navbar.menu')} aria-expanded={menuOpen} aria-controls={menuId} onClick={() => setMenuAt(menuOpen ? undefined : location.key)}><StoreIcon name={menuOpen ? 'x' : 'menu'} size={20} /></button>
            </Tooltip>
            <div id={menuId} hidden={!menuOpen} className="absolute inset-x-0 top-full max-h-[70dvh] overflow-y-auto border-b border-canvas-soft bg-canvas px-4 py-3 shadow-l2" onClick={onMenuClick}>
              <nav className="grid gap-1" aria-label={t('navbar.storeNav')}>{links}</nav>
              <div className="mt-3 border-t border-canvas-soft px-3 pt-4"><LanguageSwitch /></div>
            </div>
          </>}
          <SectionLink className="inline-flex min-h-11 shrink-0 items-center" hash="#home" aria-label={t('navbar.homeLabel')}>
            <img src="/pickaroo-wordmark.png" alt="Pickaroo" className="h-7 w-24 object-contain object-left sm:h-9 sm:w-36" width="144" height="36" />
          </SectionLink>
          <form className="order-3 flex h-12 min-w-0 basis-full items-center gap-2 rounded-full border border-control bg-canvas-soft pr-px pl-4 outline-offset-2 outline-text has-[input:focus]:outline-2 lg:order-2 lg:mx-auto lg:max-w-xl lg:flex-1 lg:basis-auto" role="search" onSubmit={event => { event.preventDefault(); onSubmitSearch() }}>
            <span aria-hidden="true" className="text-body"><StoreIcon name="search" size={20} /></span>
            <input className="h-full min-w-0 flex-1 bg-transparent text-base text-text outline-none placeholder:text-body" value={search} onChange={(event) => onSearchChange(event.target.value)} placeholder={t(searchExampleKey)} aria-label={t('navbar.searchLabel')} />
            <button className="btn-primary px-4 py-2 text-sm" type="submit">{t('navbar.searchButton')}</button>
          </form>
          <div className="order-2 ml-auto flex shrink-0 items-center gap-2 lg:order-3 lg:ml-0 lg:gap-3">
            {wide && <LanguageSwitch />}
            <Tooltip below className="hidden sm:inline-flex" text={t('navbar.favorites')}><SectionLink className="icon-btn header-favorites" hash="#favoritos" aria-label={t('navbar.favorites')}><StoreIcon name="heart" size={20} /></SectionLink></Tooltip>
            <Tooltip below text={accountLabel}><Link className="icon-btn" to={signedIn ? '/cuenta' : loginPath} aria-label={accountLabel}><StoreIcon name="user" size={20} /></Link></Tooltip>
            <Tooltip below end text={t('navbar.cart')}>
              <Link to={signedIn ? cart : `/login?next=${encodeURIComponent(cart)}`} aria-current={location.pathname === '/carrito' ? 'page' : undefined} aria-label={cartCount == null ? t('navbar.cart') : t('cart.count', { count: cartCount })} className="cart-action btn-primary gap-2 px-4 py-2">
                <StoreIcon name="shopping-cart" size={20} />
                <b aria-live="polite" className="font-medium">{cartCount ?? '…'}</b>
              </Link>
            </Tooltip>
          </div>
        </div>
      </header>
      {wide && <div className="border-b border-canvas-soft">
        <nav className="page-container flex flex-wrap gap-x-6" aria-label={t('navbar.storeNav')}>{links}</nav>
      </div>}
    </>
  )
}

export default Navbar
