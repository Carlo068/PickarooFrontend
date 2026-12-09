import { useMutation, useQuery } from '@apollo/client/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useParams } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { formatDateTime, formatMoney } from '../../format'
import type { OrderStatus } from '../../gql/graphql'
import { CancelOrderMutation, ShopperOrderQuery, ShopperOrdersQuery } from '../../graphql/operations'
import { errorKey, errorMessage } from '../../graphql/errors'
import { useDocumentTitle } from '../../i18n/useDocumentTitle'
import { paymentReturn, withoutPaymentReturn } from '../../payments/returnState'
import PaymentLabel from '../dashboard/orders/PaymentLabel'
import StatusBadge from '../dashboard/orders/StatusBadge'
import OrderPaymentNotice from './OrderPaymentNotice'

/** After the payment page the webhook may still be on its way: the order is read again this often, this many times. */
export const PAYMENT_CHECK_MS = 3000
export const PAYMENT_CHECKS = 10

export default function ShopperOrdersPage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const { id } = useParams()
  const location = useLocation()
  useDocumentTitle(id ? 'shopper.orderTitle' : 'shopper.ordersTitle')
  const list = useQuery(ShopperOrdersQuery, { variables: { userId: user!.id, limit: 50, offset: 0 }, skip: !!id, fetchPolicy: 'cache-and-network' })
  const detail = useQuery(ShopperOrderQuery, { variables: { id: id ?? '' }, skip: !id, fetchPolicy: 'cache-and-network' })
  const [cancelOrder, { loading: cancelling }] = useMutation(CancelOrderMutation)
  const [confirmingCancel, setConfirmingCancel] = useState(false)
  const [cancelError, setCancelError] = useState<unknown>(null)
  const [cancelledOrder, setCancelledOrder] = useState<{ id: string; status: OrderStatus } | null>(null)
  const keepOrderButton = useRef<HTMLButtonElement>(null)
  const cancelOrderButton = useRef<HTMLButtonElement>(null)
  const orderHeading = useRef<HTMLHeadingElement>(null)
  const returnFocus = useRef(false)
  const orders = list.data?.orders ?? []
  const order = detail.data?.order
  const back = { pathname: '/mis-pedidos', search: withoutPaymentReturn(location.search) }
  const returned = paymentReturn(location.search)
  const confirming = returned === 'completed' && order?.paymentStatus === 'REQUIRES_PAYMENT'
  const [paymentChecks, setPaymentChecks] = useState(0)
  const refetchOrder = detail.refetch
  const checkAgain = useCallback(() => setPaymentChecks(0), [])
  const cancellationDenied = cancelError != null && errorKey(cancelError) === 'errors.FORBIDDEN_ORDER_CANCEL_DENIED'

  // Reads the order again from the network (never the cache) until the card shows as authorized, a few times.
  useEffect(() => {
    if (!confirming || paymentChecks >= PAYMENT_CHECKS) return
    const timer = window.setTimeout(() => {
      refetchOrder().catch(() => undefined).finally(() => setPaymentChecks((count) => count + 1))
    }, PAYMENT_CHECK_MS)
    return () => window.clearTimeout(timer)
  }, [confirming, paymentChecks, refetchOrder])

  useEffect(() => {
    if (confirmingCancel) keepOrderButton.current?.focus()
    else if (returnFocus.current) {
      returnFocus.current = false
      cancelOrderButton.current?.focus()
    }
  }, [confirmingCancel])

  async function submitCancellation() {
    if (!id || order?.status !== 'PENDING') return
    setCancelError(null)
    try {
      const result = await cancelOrder({ variables: { id } })
      setCancelledOrder({ id, status: result.data?.cancelOrder.status ?? 'CANCELLED' })
      setConfirmingCancel(false)
      await detail.refetch()
      orderHeading.current?.focus()
    } catch (failure) {
      setConfirmingCancel(false)
      setCancelError(failure)
      setCancelledOrder(null)
      // Another actor may have accepted the order since this detail was loaded.
      await detail.refetch().catch(() => undefined)
      orderHeading.current?.focus()
    }
  }

  const dismissCancel = () => {
    returnFocus.current = true
    setConfirmingCancel(false)
  }

  if (id) return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <Link className="text-sm text-(--pickaroo-muted) hover:text-(--pickaroo-orange)" to={back}>{t('shopper.backToOrders')}</Link>
      {detail.loading && !order ? <p className="py-10" role="status">{t('orders.detail.loading')}</p> : detail.error || !order ? <section className="state-box mt-6" role="alert"><h1>{t('shopper.orderUnavailable')}</h1><p>{t('shopper.orderUnavailableText')}</p></section> : <section className="mt-5 rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="section-kicker">{order.store.name}</p><h1 ref={orderHeading} tabIndex={-1} className="mt-1 text-2xl font-semibold outline-none">{t('shopper.orderNumber', { number: order.number })}</h1><time className="text-sm text-(--pickaroo-muted)" dateTime={order.createdAt}>{formatDateTime(order.createdAt, i18n.language)}</time></div><StatusBadge status={cancelledOrder?.id === id ? cancelledOrder.status : order.status} /></div>
        <p className="mt-3 text-sm text-(--pickaroo-muted)">{t('orders.detail.payment')}: <PaymentLabel method={order.paymentMethod} status={order.paymentStatus} /></p>
        <OrderPaymentNotice method={order.paymentMethod} status={order.paymentStatus} checkoutUrl={order.checkoutUrl} expiresAt={order.paymentExpiresAt} returned={returned} gaveUp={paymentChecks >= PAYMENT_CHECKS} onCheckAgain={checkAgain} />
        {cancelError != null && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{errorKey(cancelError) === 'errors.FORBIDDEN_ORDER_CANCEL_DENIED' ? t('shopper.cancelUnavailable') : errorMessage(cancelError)}</p>}
        {confirmingCancel ? <div role="alertdialog" aria-labelledby="shopper-cancel-title" aria-describedby="shopper-cancel-text" className="mt-5 flex flex-col gap-2 rounded-xl border border-red-300 bg-red-50 p-4" onKeyDown={event => { if (event.key === 'Escape' && !cancelling) { event.stopPropagation(); dismissCancel() } }}>
          <h2 id="shopper-cancel-title" className="font-semibold text-red-900">{t('shopper.confirmCancelTitle', { number: order.number })}</h2>
          <p id="shopper-cancel-text" className="text-sm text-red-900">{t('shopper.confirmCancelText')}</p>
          <div className="flex flex-wrap gap-2"><button className="btn-danger" type="button" disabled={cancelling} onClick={() => void submitCancellation()}>{cancelling ? t('shopper.cancelling') : t('shopper.confirmCancel')}</button><button className="btn-secondary" type="button" disabled={cancelling} ref={keepOrderButton} onClick={dismissCancel}>{t('shopper.keepOrder')}</button></div>
        </div> : !cancellationDenied && (cancelledOrder?.id === id ? cancelledOrder.status : order.status) === 'PENDING' && <button className="btn-secondary mt-5" type="button" ref={cancelOrderButton} onClick={() => { setCancelError(null); setConfirmingCancel(true) }}>{t('shopper.cancelOrder')}</button>}
        <h2 className="mt-7 text-lg font-semibold">{t('orders.detail.items')}</h2>
        <ul className="mt-3 divide-y divide-(--pickaroo-border)">{order.items.map((item, index) => <li className="flex justify-between gap-4 py-3" key={`${item.name}-${index}`}><span>{item.quantity} × {item.name}</span><span className="font-medium">{formatMoney(item.lineTotal, i18n.language)}</span></li>)}</ul>
        <div className="ml-auto mt-5 grid max-w-xs gap-2 text-sm"><p className="flex justify-between"><span>{t('orders.detail.subtotal')}</span><span>{formatMoney(order.subtotal, i18n.language)}</span></p>{order.deliveryFee > 0 && <p className="flex justify-between"><span>{t('orders.detail.deliveryFee')}</span><span>{formatMoney(order.deliveryFee, i18n.language)}</span></p>}<p className="flex justify-between border-t border-(--pickaroo-border) pt-3 text-base font-medium"><span>{t('orders.detail.total')}</span><span>{formatMoney(order.total, i18n.language)}</span></p></div>
      </section>}
    </main>
  )

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <Link className="text-sm text-(--pickaroo-muted) hover:text-(--pickaroo-orange)" to="/cuenta">{t('shopper.backToAccount')}</Link>
      <h1 className="mt-4 text-3xl font-semibold">{t('shopper.ordersTitle')}</h1>
      {list.loading && orders.length === 0 ? <p className="py-10" role="status">{t('orders.loading')}</p> : list.error && orders.length === 0 ? <section className="state-box mt-6" role="alert"><h2>{t('orders.loadError')}</h2><button className="btn-brand mt-3" type="button" onClick={() => void list.refetch()}>{t('orders.retry')}</button></section> : orders.length === 0 ? <section className="mt-6 rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-8 text-center"><h2 className="text-xl font-semibold">{t('shopper.emptyTitle')}</h2><p className="mt-2 text-(--pickaroo-muted)">{t('shopper.emptyText')}</p><Link className="btn-brand mt-5 inline-block" to="/">{t('shopper.shopNow')}</Link></section> : <ul className="mt-6 grid gap-3">{orders.map((row) => <li key={row.id}><Link className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4 text-inherit no-underline hover:border-(--pickaroo-orange)" to={{ pathname: `/mis-pedidos/${row.id}`, search: location.search }}><div><strong>{t('shopper.orderNumber', { number: row.number })}</strong><p className="mt-1 text-sm text-(--pickaroo-muted)">{row.store.name} · {formatDateTime(row.createdAt, i18n.language)} · {t('orders.itemCount', { count: row.items.reduce((sum, item) => sum + item.quantity, 0) })}</p></div><div className="flex items-center gap-3">{row.paymentMethod === 'CARD' && <span className="text-sm text-(--pickaroo-muted)"><PaymentLabel method={row.paymentMethod} status={row.paymentStatus} /></span>}<StatusBadge status={row.status} /><strong>{formatMoney(row.total, i18n.language)}</strong></div></Link></li>)}</ul>}
    </main>
  )
}
