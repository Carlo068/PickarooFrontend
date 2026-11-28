import { useQuery } from '@apollo/client/react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useParams } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { formatDateTime, formatMoney } from '../../format'
import { ShopperOrderQuery, ShopperOrdersQuery } from '../../graphql/operations'
import { useDocumentTitle } from '../../i18n/useDocumentTitle'
import StatusBadge from '../dashboard/orders/StatusBadge'

export default function ShopperOrdersPage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const { id } = useParams()
  const location = useLocation()
  useDocumentTitle(id ? 'shopper.orderTitle' : 'shopper.ordersTitle')
  const list = useQuery(ShopperOrdersQuery, { variables: { userId: user!.id, limit: 50, offset: 0 }, skip: !!id, fetchPolicy: 'cache-and-network' })
  const detail = useQuery(ShopperOrderQuery, { variables: { id: id ?? '' }, skip: !id, fetchPolicy: 'cache-and-network' })
  const orders = list.data?.orders ?? []
  const order = detail.data?.order
  const back = { pathname: '/mis-pedidos', search: location.search }

  if (id) return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <Link className="text-sm text-(--pickaroo-muted) hover:text-(--pickaroo-orange)" to={back}>{t('shopper.backToOrders')}</Link>
      {detail.loading && !order ? <p className="py-10" role="status">{t('orders.detail.loading')}</p> : detail.error || !order ? <section className="state-box mt-6" role="alert"><h1>{t('shopper.orderUnavailable')}</h1><p>{t('shopper.orderUnavailableText')}</p></section> : <section className="mt-5 rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="section-kicker">{order.store.name}</p><h1 className="mt-1 text-2xl font-bold">{t('shopper.orderNumber', { number: order.number })}</h1><time className="text-sm text-(--pickaroo-muted)" dateTime={order.createdAt}>{formatDateTime(order.createdAt, i18n.language)}</time></div><StatusBadge status={order.status} /></div>
        <h2 className="mt-7 text-lg font-bold">{t('orders.detail.items')}</h2>
        <ul className="mt-3 divide-y divide-(--pickaroo-border)">{order.items.map((item, index) => <li className="flex justify-between gap-4 py-3" key={`${item.name}-${index}`}><span>{item.quantity} × {item.name}</span><span className="font-semibold">{formatMoney(item.lineTotal, i18n.language)}</span></li>)}</ul>
        <div className="ml-auto mt-5 grid max-w-xs gap-2 text-sm"><p className="flex justify-between"><span>{t('orders.detail.subtotal')}</span><span>{formatMoney(order.subtotal, i18n.language)}</span></p>{order.deliveryFee > 0 && <p className="flex justify-between"><span>{t('orders.detail.deliveryFee')}</span><span>{formatMoney(order.deliveryFee, i18n.language)}</span></p>}<p className="flex justify-between border-t border-(--pickaroo-border) pt-3 text-base font-bold"><span>{t('orders.detail.total')}</span><span>{formatMoney(order.total, i18n.language)}</span></p></div>
      </section>}
    </main>
  )

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <Link className="text-sm text-(--pickaroo-muted) hover:text-(--pickaroo-orange)" to="/cuenta">{t('shopper.backToAccount')}</Link>
      <h1 className="mt-4 text-3xl font-bold">{t('shopper.ordersTitle')}</h1>
      {list.loading && orders.length === 0 ? <p className="py-10" role="status">{t('orders.loading')}</p> : list.error && orders.length === 0 ? <section className="state-box mt-6" role="alert"><h2>{t('orders.loadError')}</h2><button className="btn-brand mt-3" type="button" onClick={() => void list.refetch()}>{t('orders.retry')}</button></section> : orders.length === 0 ? <section className="mt-6 rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-8 text-center"><h2 className="text-xl font-semibold">{t('shopper.emptyTitle')}</h2><p className="mt-2 text-(--pickaroo-muted)">{t('shopper.emptyText')}</p><Link className="btn-brand mt-5 inline-block" to="/">{t('shopper.shopNow')}</Link></section> : <ul className="mt-6 grid gap-3">{orders.map((row) => <li key={row.id}><Link className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4 text-inherit no-underline hover:border-(--pickaroo-orange)" to={{ pathname: `/mis-pedidos/${row.id}`, search: location.search }}><div><strong>{t('shopper.orderNumber', { number: row.number })}</strong><p className="mt-1 text-sm text-(--pickaroo-muted)">{row.store.name} · {formatDateTime(row.createdAt, i18n.language)} · {t('orders.itemCount', { count: row.items.reduce((sum, item) => sum + item.quantity, 0) })}</p></div><div className="flex items-center gap-3"><StatusBadge status={row.status} /><strong>{formatMoney(row.total, i18n.language)}</strong></div></Link></li>)}</ul>}
    </main>
  )
}
