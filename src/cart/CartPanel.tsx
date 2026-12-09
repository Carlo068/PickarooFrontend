import { useState } from 'react'
import type { ReactNode } from 'react'
import { useQuery } from '@apollo/client/react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { formatMoney } from '../format'
import { errorMessage } from '../graphql/errors'
import { ShopperAddressesQuery } from '../graphql/operations'
import { PaymentMethodSelector } from './PaymentMethodSelector'
import type { useShopperCart } from './useShopperCart'
import { CatalogImage } from '../components/CatalogImage'
import { StoreIcon } from '../components/StoreIcon'

/** One card of the checkout column (items, fulfilment and payment method). */
function CheckoutSection({ title, id, children }: { title: string; id: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-canvas-soft bg-canvas p-4 md:p-6" aria-labelledby={id}>
      <h3 id={id} className="text-title-small font-bold">{title}</h3>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function SummaryRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${strong ? 'text-lead font-medium' : 'text-body'}`}>
      <dt>{label}</dt>
      <dd className={strong ? 'text-text' : 'text-text tabular-nums'}>{value}</dd>
    </div>
  )
}

export function CartPanel({ state }: { state: ReturnType<typeof useShopperCart> }) {
  const { t, i18n } = useTranslation()
  const location = useLocation()
  const { cart, busy, error } = state
  const [selectedAddressId, setSelectedAddressId] = useState('')
  const addressesQuery = useQuery(ShopperAddressesQuery, { skip: state.mode !== 'DELIVERY' })
  const addresses = addressesQuery.data?.me?.addresses ?? []
  const addressId = selectedAddressId || addressesQuery.data?.me?.defaultAddress?.id || ''
  const lines = cart?.items.filter(line => line.available).map(line => ({
    productId: line.product?.id, packageId: line.package?.id,
    name: line.product?.name ?? line.package?.name ?? '',
    imageUrl: line.product?.imageUrl ?? line.package?.imageUrl,
    quantity: line.quantity,
  })) ?? []
  const ready = !!cart?.quote?.quoteId && !cart.unavailable.length && !cart.quoteError
  const hasItems = !!cart && cart.itemCount !== 0
  // The quote is shown only when it matches the chosen mode; with no quote there is nothing pending to show.
  const quote = cart?.quote && cart.quote.mode === state.mode ? cart.quote : null
  const canCheckout = !busy && !state.redirecting && ready && !(state.mode === 'DELIVERY' && (!addressId || addressesQuery.loading || !!addressesQuery.error))
  return (
    <section id="carrito" className="scroll-mt-40 bg-canvas-softer" aria-labelledby="cart-heading">
      <div className="page-container py-10 md:py-14">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h2 id="cart-heading" className="text-title-card font-bold md:text-display-section">{t('navbar.cart')}</h2>
          {busy && <p role="status" className="flex items-center gap-2 text-sm text-body"><span className="spinner" aria-hidden="true" />{t('cart.updating')}</p>}
        </div>
        {error && <div role="alert" className="notice notice-negative mb-4 flex flex-wrap items-center justify-between gap-3"><span>{errorMessage(error)}</span><button type="button" disabled={busy} onClick={state.retry}>{t('catalog.retry')}</button></div>}
        {state.completedOrder && (state.completedOrder.awaitingPayment
          ? <p role="status" className="notice notice-warning mb-4">{t('cart.awaitingPayment', { number: state.completedOrder.number })} <Link className="font-medium underline underline-offset-4" to={`/mis-pedidos/${state.completedOrder.id}`}>{t('cart.viewOrder')}</Link></p>
          : <p role="status" className="notice notice-positive mb-4">{t('cart.orderConfirmed', { number: state.completedOrder.number, total: formatMoney(state.completedOrder.total, i18n.language) })}</p>)}

        {cart?.itemCount === 0 && <section className="mx-auto grid max-w-xl justify-items-center rounded-2xl bg-canvas px-6 py-12 text-center" role="status" aria-labelledby="cart-empty-title">
          <span className="grid size-16 place-items-center rounded-full bg-canvas-soft text-text" aria-hidden="true">
            <StoreIcon name="shopping-cart" size={28} />
          </span>
          <h3 id="cart-empty-title" className="mt-5 text-title-small font-bold">{t('cart.empty')}</h3>
          <p className="mt-2 max-w-sm text-body">{t('cart.emptyHint')}</p>
          <Link className="btn-primary mt-6" to={{ pathname: '/', search: location.search, hash: 'catalogo' }}>{t('cart.emptyAction')}</Link>
        </section>}

        {hasItems && <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
          <div className="grid min-w-0 gap-4">
            <CheckoutSection id="cart-items-heading" title={t('cart.itemsTitle')}>
              <ul className="divide-y divide-canvas-soft">{[...lines, ...(cart?.unavailable ?? [])].map(line => {
                const id = { productId: line.productId, packageId: line.packageId }
                const imageUrl = 'imageUrl' in line ? line.imageUrl : null
                const unavailable = 'availableQuantity' in line
                return <li key={line.productId ? 'product-' + line.productId : 'package-' + line.packageId} className="cart-line flex flex-wrap items-center gap-x-4 gap-y-3 py-4 first:pt-0 last:pb-0">
                  <CatalogImage imageUrl={imageUrl} alt={line.name} className="cart-line-image" />
                  <div className="min-w-0 flex-1 basis-40">
                    <strong className="block font-medium">{line.name}</strong>
                    {unavailable && <span className="mt-1 block text-sm text-negative">{t('cart.reasons.' + line.reason)} {t('cart.unavailable', { count: line.availableQuantity })}</span>}
                    {unavailable && line.availableQuantity > 0 && line.availableQuantity < line.quantity &&
                      <button className="btn-secondary mt-2 min-h-9 px-3 py-1.5 text-sm" disabled={busy} onClick={() => state.change(id, line.availableQuantity)}>{t('cart.adjust', { count: line.availableQuantity })}</button>}
                  </div>
                  <div className="ml-auto flex items-center gap-3">
                    <div className="flex items-center gap-1 rounded-full bg-canvas-soft p-1">
                      <button className="icon-btn size-9 bg-canvas" type="button" disabled={busy || line.quantity <= 1} aria-label={t('cart.less', { name: line.name })} onClick={() => state.change(id, line.quantity - 1)}><span aria-hidden="true">−</span></button>
                      <span className="min-w-8 text-center font-medium tabular-nums">{line.quantity}</span>
                      <button className="icon-btn size-9 bg-canvas" type="button" disabled={busy || unavailable} aria-label={t('cart.more', { name: line.name })} onClick={() => state.change(id, line.quantity + 1)}><span aria-hidden="true">+</span></button>
                    </div>
                    <button className="text-sm font-medium underline underline-offset-4 disabled:text-muted" type="button" disabled={busy} aria-label={t('cart.removeNamed', { name: line.name })} onClick={() => state.remove(id)}>{t('cart.remove')}</button>
                  </div>
                </li>
              })}</ul>
            </CheckoutSection>

            <CheckoutSection id="cart-fulfilment-heading" title={t('cart.fulfillment')}>
              <fieldset className="grid gap-3 sm:grid-cols-2">
                <legend className="sr-only">{t('cart.fulfillment')}</legend>
                <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 border-canvas-soft p-4 font-medium has-[:checked]:border-ink"><input type="radio" name="order-mode" checked={state.mode === 'PICKUP'} onChange={() => state.setMode('PICKUP')} /> {t('cart.pickup')}</label>
                <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 border-canvas-soft p-4 font-medium has-[:checked]:border-ink"><input type="radio" name="order-mode" checked={state.mode === 'DELIVERY'} onChange={() => state.setMode('DELIVERY')} /> {t('cart.delivery')}</label>
              </fieldset>
              {state.mode === 'DELIVERY' && <div className="mt-4">
                {addressesQuery.loading && <p role="status" className="text-sm text-body">{t('addresses.loading')}</p>}
                {addressesQuery.error && <p role="alert" className="notice notice-negative">{errorMessage(addressesQuery.error)}</p>}
                {!addressesQuery.loading && !addresses.length && <p className="text-sm">{t('cart.noAddresses')} <Link className="font-medium underline underline-offset-4" to="/cuenta">{t('addresses.manage')}</Link></p>}
                {!!addresses.length && <label className="grid gap-2 text-sm font-medium">{t('cart.address')}
                  <select className="form-control" value={addressId} onChange={event => setSelectedAddressId(event.target.value)}>
                    {addresses.map(address => <option key={address.id} value={address.id}>{address.label}: {address.street}, {address.city}</option>)}
                  </select>
                </label>}
              </div>}
            </CheckoutSection>
            <CheckoutSection id="cart-payment-heading" title={t('cart.payment.title')}>
              <PaymentMethodSelector value={state.paymentMethod} onChange={state.setPaymentMethod} acceptsCard={!!cart.store?.acceptsCardPayments} disabled={busy || state.redirecting} />
            </CheckoutSection>
          </div>

          {/* Desktop: one sticky summary card holding the CTA. Mobile: `contents`, so the CTA bar sticks to the bottom of the whole cart. */}
          <div className="contents lg:sticky lg:top-28 lg:block lg:rounded-2xl lg:bg-canvas lg:p-6 lg:shadow-l2">
            <section className="rounded-2xl bg-canvas p-4 md:p-6 lg:rounded-none lg:p-0" aria-labelledby="cart-summary-heading">
              <h3 id="cart-summary-heading" className="text-title-small font-bold">{t('cart.summaryTitle')}</h3>
              {cart?.store && <p className="mt-2 text-sm text-body"><span className="font-medium text-text">{cart.store.name}</span> · {state.mode === 'DELIVERY' ? t('cart.deliveryRequirements', { fee: formatMoney(cart.store.deliveryFee, i18n.language), threshold: cart.store.freeDeliveryThreshold == null ? t('cart.noFreeDelivery') : formatMoney(cart.store.freeDeliveryThreshold, i18n.language) }) : t('cart.pickupRequirements')}</p>}
              {quote && <dl className="mt-4 grid gap-2 border-t border-canvas-soft pt-4">
                <SummaryRow label={t('cart.subtotal')} value={formatMoney(quote.subtotal, i18n.language)} />
                {state.mode === 'DELIVERY' && <SummaryRow label={t('cart.deliveryFeeLabel')} value={formatMoney(quote.deliveryFee, i18n.language)} />}
                <div className="mt-2 border-t border-canvas-soft pt-3"><SummaryRow strong label={t('cart.total')} value={formatMoney(quote.total, i18n.language)} /></div>
              </dl>}
              {cart?.quote && !quote && <p role="status" className="mt-4 text-sm text-body">{t('cart.requoteForMode')}</p>}
              {cart?.quoteError && <p role="alert" className="notice notice-negative mt-4">{t('cart.quoteFailed')}</p>}
              {state.reviewed && <p role="status" className={`notice mt-4 ${ready ? 'notice-positive' : 'notice-warning'}`}>{t(ready ? 'cart.reviewed' : 'cart.needsReview')}</p>}
              {state.redirecting && <p role="status" className="notice mt-4 bg-canvas-soft">{t('cart.redirecting')}</p>}
              {state.checkoutError && <p role="alert" className="notice notice-negative mt-4">{t('cart.checkoutFailed')} {errorMessage(state.checkoutError)}</p>}
            </section>
            <div className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-2 border-t border-canvas-soft bg-canvas px-4 py-3 shadow-l2 sm:flex-row-reverse md:-mx-8 md:px-8 lg:static lg:mx-0 lg:mt-6 lg:flex-col lg:border-0 lg:p-0 lg:shadow-none">
              {state.reviewed && <button type="button" className="btn-primary btn-lg flex-1" disabled={!canCheckout} onClick={() => state.checkout(addressId)}>{t(state.paymentMethod === 'CARD' ? 'cart.checkoutCard' : 'cart.checkout')}</button>}
              <button type="button" className={`${state.reviewed ? 'btn-secondary' : 'btn-primary btn-lg'} flex-1`} disabled={busy} onClick={state.review}>{t('cart.review')}</button>
            </div>
          </div>
        </div>}
      </div>
    </section>
  )
}
