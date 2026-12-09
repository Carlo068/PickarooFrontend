import { useMutation, useQuery } from '@apollo/client/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useParams } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { formatDateTime, formatMoney } from '../../format'
import type { OrderStatus } from '../../gql/graphql'
import { CancelOrderMutation, ShopperOrderQuery, ShopperOrdersQuery } from '../../graphql/operations'
import { errorKey } from '../../graphql/errors'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { EmptyState } from '../../components/EmptyState'
import { CopyErrorDetails, ErrorNotice } from '../../components/ErrorNotice'
import { RowsSkeleton } from '../../components/Skeleton'
import { StoreIcon } from '../../components/StoreIcon'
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
  const detail = useQuery(ShopperOrderQuery, { variables: { id: id ?? '' }, skip: !id, fetchPolicy: 'no-cache' })
  const [cancelOrder, { loading: cancelling }] = useMutation(CancelOrderMutation)
  const [confirmingCancel, setConfirmingCancel] = useState(false)
  const [cancelError, setCancelError] = useState<unknown>(null)
  const [cancelledOrder, setCancelledOrder] = useState<{ id: string; status: OrderStatus } | null>(null)
  const orderHeading = useRef<HTMLHeadingElement>(null)
  const orders = list.data?.orders ?? []
  const order = detail.data?.order
  const status = cancelledOrder?.id === id ? cancelledOrder?.status : order?.status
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

  if (id) return (
    <main className="page-container py-10">
      <div className="mx-auto max-w-4xl">
        <Link className="btn-text" to={back}>{t('shopper.backToOrders')}</Link>
        {detail.loading && !order ? <RowsSkeleton className="mt-4" label={t('orders.detail.loading')} /> : detail.error || !order ? <section className="state-box mt-6" role="alert">
          <h1 className="text-title-small font-bold text-text">{t('shopper.orderUnavailable')}</h1>
          <p>{t('shopper.orderUnavailableText')}</p>
          {detail.error && <>
            <button className="btn-secondary" type="button" onClick={() => void detail.refetch().catch(() => undefined)}>{t('orders.retry')}</button>
            <CopyErrorDetails error={detail.error} operation="ShopperOrder" />
          </>}
        </section> : <section className="card mt-4">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="section-kicker">{order.store.name}</p><h1 ref={orderHeading} tabIndex={-1} className="mt-1 text-title-card font-bold outline-none">{t('shopper.orderNumber', { number: order.number })}</h1><time className="text-sm text-body" dateTime={order.createdAt}>{formatDateTime(order.createdAt, i18n.language)}</time></div><StatusBadge status={status ?? order.status} /></div>
          <p className="mt-3 text-sm text-body">{t('orders.detail.payment')}: <PaymentLabel method={order.paymentMethod} status={order.paymentStatus} /></p>
          <OrderPaymentNotice method={order.paymentMethod} status={order.paymentStatus} checkoutUrl={order.checkoutUrl} expiresAt={order.paymentExpiresAt} returned={returned} gaveUp={paymentChecks >= PAYMENT_CHECKS} onCheckAgain={checkAgain} />
          {cancellationDenied ? <p role="alert" className="notice notice-negative mt-4">{t('shopper.cancelUnavailable')}</p> : cancelError != null && <ErrorNotice className="mt-4" error={cancelError} operation="CancelOrder" />}
          {!cancellationDenied && status === 'PENDING' && <button className="btn-secondary mt-5 text-negative" type="button" onClick={() => { setCancelError(null); setConfirmingCancel(true) }}>{t('shopper.cancelOrder')}</button>}
          <h2 className="mt-8 text-title-small font-bold">{t('orders.detail.items')}</h2>
          <ul className="mt-3 divide-y divide-canvas-soft rounded-2xl border border-canvas-soft px-4">{order.items.map((item, index) => <li className="flex justify-between gap-4 py-3" key={`${item.name}-${index}`}><span className="min-w-0">{item.quantity} × {item.name}</span><span className="font-medium">{formatMoney(item.lineTotal, i18n.language)}</span></li>)}</ul>
          <div className="mt-5 ml-auto grid max-w-xs gap-2 text-sm"><p className="flex justify-between"><span>{t('orders.detail.subtotal')}</span><span>{formatMoney(order.subtotal, i18n.language)}</span></p>{order.deliveryFee > 0 && <p className="flex justify-between"><span>{t('orders.detail.deliveryFee')}</span><span>{formatMoney(order.deliveryFee, i18n.language)}</span></p>}<p className="flex justify-between border-t border-canvas-soft pt-3 text-base font-medium"><span>{t('orders.detail.total')}</span><span>{formatMoney(order.total, i18n.language)}</span></p></div>
        </section>}
      </div>
      {confirmingCancel && order && <ConfirmDialog
        title={t('shopper.confirmCancelTitle', { number: order.number })}
        text={t('shopper.confirmCancelText')}
        confirmLabel={cancelling ? t('shopper.cancelling') : t('shopper.confirmCancel')}
        cancelLabel={t('shopper.keepOrder')}
        busy={cancelling}
        onCancel={() => setConfirmingCancel(false)}
        onConfirm={() => void submitCancellation()}
      />}
    </main>
  )

  return (
    <main className="page-container py-10">
      <Link className="btn-text" to="/cuenta">{t('shopper.backToAccount')}</Link>
      <h1 className="mt-2 text-title-card font-bold md:text-display-section">{t('shopper.ordersTitle')}</h1>
      <div className="mt-6">
        {list.loading && orders.length === 0 ? <RowsSkeleton heading={false} label={t('orders.loading')} /> : list.error && orders.length === 0 ? <section className="state-box" role="alert">
          <h2 className="text-title-small font-bold text-text">{t('orders.loadError')}</h2>
          <button className="btn-primary" type="button" onClick={() => void list.refetch().catch(() => undefined)}>{t('orders.retry')}</button>
          <CopyErrorDetails error={list.error} operation="ShopperOrders" />
        </section> : orders.length === 0 ? <EmptyState level="h2" title={t('shopper.emptyTitle')} text={t('shopper.emptyText')}><Link className="btn-primary mt-2" to="/">{t('shopper.shopNow')}</Link></EmptyState> : <ul className="divide-y divide-canvas-soft overflow-hidden rounded-2xl border border-canvas-soft bg-canvas">{orders.map((row) => <li key={row.id}>
          <Link className="flex flex-wrap items-center justify-between gap-4 p-4 hover:bg-canvas-softer focus-visible:-outline-offset-2 md:px-6" to={{ pathname: `/mis-pedidos/${row.id}`, search: location.search }}>
            <div className="min-w-0"><strong>{t('shopper.orderNumber', { number: row.number })}</strong><p className="mt-1 text-sm text-body">{row.store.name} · {formatDateTime(row.createdAt, i18n.language)} · {t('orders.itemCount', { count: row.items.reduce((sum, item) => sum + item.quantity, 0) })}</p></div>
            <div className="flex flex-wrap items-center gap-3">{row.paymentMethod === 'CARD' && <span className="text-sm text-body"><PaymentLabel method={row.paymentMethod} status={row.paymentStatus} /></span>}<StatusBadge status={row.status} /><strong>{formatMoney(row.total, i18n.language)}</strong><StoreIcon name="chevron-right" size={18} /></div>
          </Link>
        </li>)}</ul>}
      </div>
    </main>
  )
}
