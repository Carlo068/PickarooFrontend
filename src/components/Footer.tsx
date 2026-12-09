import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

const linkClass = 'inline-flex min-h-11 items-center text-sm text-white/80 hover:text-white hover:underline'

/** Petrol full-bleed footer: brand column plus link columns (4 on desktop, 2 on tablet, 1 on mobile). */
function Footer() {
  const { t } = useTranslation()
  const columns: { title: string; links: { label: string; to: string }[] }[] = [
    { title: t('footer.shopTitle'), links: [
      { label: t('navbar.home'), to: '/#home' },
      { label: t('navbar.shop'), to: '/#catalogo' },
      { label: t('navbar.offers'), to: '/?collection=offers#catalogo' },
      { label: t('navbar.favoritesLink'), to: '/#favoritos' },
    ] },
    { title: t('footer.accountTitle'), links: [
      { label: t('navbar.profile'), to: '/cuenta' },
      { label: t('personal.orders'), to: '/mis-pedidos' },
      { label: t('navbar.lists'), to: '/#listas' },
    ] },
    { title: t('footer.businessTitle'), links: [
      { label: t('footer.registerStore'), to: '/registrar-tienda' },
      { label: t('footer.applicationStatus'), to: '/registrar-tienda/estado' },
      { label: t('footer.teamSignIn'), to: '/login' },
    ] },
  ]
  return (
    <footer className="bg-band text-white">
      <div className="page-container grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4 lg:py-16">
        <div className="flex flex-col gap-3">
          <img src="/pickaroo-wordmark.png" alt="Pickaroo" className="h-8 w-32 object-contain object-left" width="128" height="32" />
          <p className="text-sm text-white/80">{t('footer.tagline')}</p>
          <p className="text-lead font-medium">{t('footer.slogan')}</p>
        </div>
        {columns.map(column => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="text-base font-medium">{column.title}</h2>
            <ul className="mt-2 flex flex-col">
              {column.links.map(link => <li key={link.to}><Link className={linkClass} to={link.to}>{link.label}</Link></li>)}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-white/15">
        <p className="page-container py-6 text-xs text-white/80">{t('footer.copyright', { year: new Date().getFullYear() })}</p>
      </div>
    </footer>
  )
}

export default Footer
