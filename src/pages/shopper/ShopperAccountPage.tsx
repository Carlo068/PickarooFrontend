import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { useDocumentTitle } from '../../i18n/useDocumentTitle'

export default function ShopperAccountPage() {
  const { t } = useTranslation()
  const { user, signOut } = useAuth()
  useDocumentTitle('shopper.accountTitle')
  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <Link className="text-sm text-(--pickaroo-muted) hover:text-(--pickaroo-orange)" to="/">{t('shopper.backToStore')}</Link>
      <section className="mt-5 rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-6 shadow-sm">
        <p className="section-kicker">{t('shopper.accountKicker')}</p>
        <h1 className="mt-1 text-3xl font-bold">{t('shopper.accountTitle')}</h1>
        <div className="mt-6 grid gap-1"><span className="font-semibold">{user?.name}</span><span className="text-(--pickaroo-muted)">{user?.email}</span></div>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link className="btn-brand" to="/mis-pedidos">{t('shopper.viewOrders')}</Link>
          <button className="rounded-lg border border-(--pickaroo-border) px-4 py-2 font-semibold" type="button" onClick={() => void signOut()}>{t('shopper.signOut')}</button>
        </div>
      </section>
    </main>
  )
}
