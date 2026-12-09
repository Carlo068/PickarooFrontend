import { useState } from 'react'
import type { ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { useQuery } from '@apollo/client/react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { formatMoney } from '../format'
import { errorMessage } from '../graphql/errors'
import { ShopperAddressesQuery } from '../graphql/operations'
import { CartSkeleton } from './CartSkeleton'
import { CheckoutErrorNotice } from './CheckoutErrorNotice'
import { PaymentMethodSelector } from './PaymentMethodSelector'
import type { useShopperCart } from './useShopperCart'
import { CatalogImage } from '../components/CatalogImage'
import { StoreIcon } from '../components/StoreIcon'
import { Tooltip } from '../components/Tooltip'

/** One card of the checkout column (items, fulfilment and payment method). */
function CheckoutSection({ title, id, children }: { title: string; id: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-canvas-soft bg-canvas p-4 md:p-6" aria-labelledby={id}>
      <h2 id={id} className="text-title-small font-bold">{title}</h2>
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

/** What keeps the order from being placed. The value is also the key of its message (`cart.missing.*`). */
type Missing = 'items' | 'quote' | 'address' | 'addressesFailed' | 'addressesLoading'

/** Id of the control that fixes each problem: it takes the focus when the shopper confirms anyway. */
const FIX_ID: Record<Missing, string> = {
  items: 'cart-fix-items',
  quote: 'cart-fix-quote',
  address: 'cart-fix-address',
  addressesFailed: 'cart-fix-address',
  addressesLoading: 'cart-fix-address',
}
const ADDRESS_CAUSES: Missing[] = ['address', 'addressesFailed', 'addressesLoading']
const MESSAGE_ID = 'cart-missing-message'

const OPTION_CARD = 'flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 border-canvas-soft p-4 font-medium has-[:checked]:border-brand'
const LINK_BUTTON = 'inline-flex min-h-11 items-center font-medium underline underline-offset-4'

export function CartPanel({ state }: { state: ReturnType<typeof useShopperCart> }) {
  const { t, i18n } = useTranslation()
  const location = useLocation()
  const { cart, busy, error } = state
  const [blocked, setBlocked] = useState<Missing>()
  const addressesQuery = useQuery(ShopperAddressesQuery, { skip: state.mode !== 'DELIVERY' })
  const addresses = addressesQuery.data?.me?.addresses ?? []
  // The chosen address while it exists, else the default one, else the first: always what the select shows.
  const addressId = [state.addressId, addressesQuery.data?.me?.defaultAddress?.id, addresses[0]?.id]
    .find(id => id && addresses.some(address => address.id === id)) ?? ''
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

  function findMissing(): Missing | undefined {
    if (cart?.unavailable.length) return 'items'
    if (!ready || !quote) return 'quote'
    if (state.mode !== 'DELIVERY') return undefined
    if (addressesQuery.loading) return 'addressesLoading'
    if (addressesQuery.error) return 'addressesFailed'
    return addressId ? undefined : 'address'
  }
  const missing = findMissing()
  // The message goes away as soon as its cause changes, and it only comes back with another click.
  if (blocked && blocked !== missing) setBlocked(undefined)

  function confirmOrder() {
    if (busy || state.redirecting) return
    if (!missing) return void state.checkout(addressId)
    // Rendered first, so the control that takes the focus is already described by the message.
    flushSync(() => setBlocked(missing))
    document.getElementById(FIX_ID[missing])?.focus()
  }

  const isBlockedBy = (causes: Missing[]) => !!blocked && causes.includes(blocked)
  const describedBy = (...causes: Missing[]) => isBlockedBy(causes) ? MESSAGE_ID : undefined
  const message = (...causes: Missing[]) => isBlockedBy(causes) && <p id={MESSAGE_ID} className="text-sm font-medium text-negative">{t('cart.missing.' + blocked)}</p>

  return (
    <section id="carrito" aria-labelledby="cart-heading">
      <div className="page-container py-8 md:py-12">
        <h1 id="cart-heading" className="text-title-card font-bold md:text-display-section">{t('navbar.cart')}</h1>
        {/* Always there, so an update never moves the page. */}
        <p role="status" className="mt-1 mb-4 flex min-h-6 items-center gap-2 text-sm text-body">{busy && cart && <><span className="spinner" aria-hidden="true" />{t('cart.updating')}</>}</p>
        {error && <div role="alert" className="notice notice-negative mb-4 flex flex-wrap items-center justify-between gap-3"><span>{errorMessage(error)}</span><button type="button" disabled={busy} onClick={state.retry}>{t('catalog.retry')}</button></div>}
        {state.completedOrder && (state.completedOrder.awaitingPayment
          ? <p role="status" className="notice notice-warning mb-4">{t('cart.awaitingPayment', { number: state.completedOrder.number })} <Link className={LINK_BUTTON} to={`/mis-pedidos/${state.completedOrder.id}`}>{t('cart.viewOrder')}</Link></p>
          : <p role="status" className="notice notice-positive mb-4">{t('cart.orderConfirmed', { number: state.completedOrder.number, total: formatMoney(state.completedOrder.total, i18n.language) })}</p>)}

        {!cart && busy && !error && <CartSkeleton />}

        {cart?.itemCount === 0 && <section className="mx-auto grid max-w-xl justify-items-center rounded-2xl bg-canvas px-6 py-12 text-center" role="status" aria-labelledby="cart-empty-title">
          <span className="grid size-16 place-items-center rounded-full bg-canvas-soft text-text" aria-hidden="true">
            <StoreIcon name="shopping-cart" size={28} />
          </span>
          <h2 id="cart-empty-title" className="mt-4 text-title-small font-bold">{t('cart.empty')}</h2>
          <p className="mt-2 max-w-sm text-body">{t('cart.emptyHint')}</p>
          <Link className="btn-primary mt-6" to={{ pathname: '/', search: location.search, hash: 'catalogo' }}>{t('cart.emptyAction')}</Link>
        </section>}

        {hasItems && <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8">
          <div className="grid min-w-0 gap-4">
            <CheckoutSection id="cart-items-heading" title={t('cart.itemsTitle')}>
              {isBlockedBy(['items']) && <div className="mb-4">{message('items')}</div>}
              <ul className="divide-y divide-canvas-soft">{[...lines, ...cart.unavailable].map(line => {
                const id = { productId: line.productId, packageId: line.packageId }
                const imageUrl = 'imageUrl' in line ? line.imageUrl : null
                const unavailable = 'availableQuantity' in line
                const adjustable = unavailable && line.availableQuantity > 0 && line.availableQuantity < line.quantity
                // The first control that fixes the first unavailable line takes the focus.
                const fix = line === cart.unavailable[0] ? { id: FIX_ID.items, 'aria-describedby': describedBy('items') } : undefined
                return <li key={line.productId ? 'product-' + line.productId : 'package-' + line.packageId} className="cart-line flex flex-wrap items-center gap-x-4 gap-y-3 py-4 first:pt-0 last:pb-0">
                  <CatalogImage imageUrl={imageUrl} alt={line.name} className="cart-line-image" />
                  <div className="min-w-0 flex-1 basis-40">
                    <strong className="block font-medium">{line.name}</strong>
                    {unavailable && <span className="mt-1 block text-sm text-negative">{t('cart.reasons.' + line.reason)} {t('cart.unavailable', { count: line.availableQuantity })}</span>}
                    {adjustable && <button {...fix} className="btn-secondary mt-2 scroll-my-40 text-sm" type="button" disabled={busy} onClick={() => state.change(id, line.availableQuantity)}>{t('cart.adjust', { count: line.availableQuantity })}</button>}
                  </div>
                  <div className="ml-auto flex items-center gap-3">
                    <div className="flex items-center gap-1 rounded-full bg-canvas-soft p-1">
                      <Tooltip text={t('cart.removeOne')}><button className="icon-btn bg-canvas" type="button" disabled={busy || line.quantity <= 1} aria-label={t('cart.less', { name: line.name })} onClick={() => state.change(id, line.quantity - 1)}><StoreIcon name="minus" size={20} /></button></Tooltip>
                      <span className="min-w-8 text-center font-medium tabular-nums">{line.quantity}</span>
                      <Tooltip text={t('cart.addOne')}><button className="icon-btn bg-canvas" type="button" disabled={busy || unavailable} aria-label={t('cart.more', { name: line.name })} onClick={() => state.change(id, line.quantity + 1)}><StoreIcon name="plus" size={20} /></button></Tooltip>
                    </div>
                    <button {...(adjustable ? undefined : fix)} className={`${LINK_BUTTON} scroll-my-40 text-sm disabled:text-muted`} type="button" disabled={busy} aria-label={t('cart.removeNamed', { name: line.name })} onClick={() => state.remove(id)}>{t('cart.remove')}</button>
                  </div>
                </li>
              })}</ul>
            </CheckoutSection>

            <CheckoutSection id="cart-fulfilment-heading" title={t('cart.fulfillment')}>
              <fieldset className="grid gap-3 sm:grid-cols-2">
                <legend className="sr-only">{t('cart.fulfillment')}</legend>
                <label className={OPTION_CARD}><input type="radio" name="order-mode" className="accent-brand" checked={state.mode === 'PICKUP'} onChange={() => state.setMode('PICKUP')} /> {t('cart.pickup')}</label>
                <label className={OPTION_CARD}><input type="radio" name="order-mode" className="accent-brand" checked={state.mode === 'DELIVERY'} onChange={() => state.setMode('DELIVERY')} /> {t('cart.delivery')}</label>
              </fieldset>
              {state.mode === 'DELIVERY' && <div className="mt-4 grid gap-2">
                {addressesQuery.loading && <p id={FIX_ID.addressesLoading} tabIndex={-1} role="status" aria-describedby={describedBy('addressesLoading')} className="scroll-my-40 text-sm text-body">{t('addresses.loading')}</p>}
                {!addressesQuery.loading && addressesQuery.error && <div className="notice notice-negative flex flex-wrap items-center justify-between gap-3"><span role="alert">{errorMessage(addressesQuery.error)}</span><button id={FIX_ID.addressesFailed} aria-describedby={describedBy('addressesFailed')} type="button" className="btn-secondary scroll-my-40" onClick={() => void addressesQuery.refetch().catch(() => undefined)}>{t('addresses.retry')}</button></div>}
                {!addressesQuery.loading && !addressesQuery.error && !addresses.length && <div className="text-sm"><p>{t('cart.noAddresses')}</p><Link id={FIX_ID.address} aria-describedby={describedBy('address')} className={`${LINK_BUTTON} scroll-my-40`} to="/cuenta">{t('addresses.manage')}</Link></div>}
                {!!addresses.length && <label className="grid gap-2 text-sm font-medium">{t('cart.address')}
                  <select className="form-control border-body aria-[invalid=true]:border-negative" value={addressId} aria-invalid={isBlockedBy(ADDRESS_CAUSES)} aria-describedby={describedBy(...ADDRESS_CAUSES)} onChange={event => state.setAddressId(event.target.value)}>
                    {addresses.map(address => <option key={address.id} value={address.id}>{address.label}: {address.street}, {address.city}</option>)}
                  </select>
                </label>}
                {message(...ADDRESS_CAUSES)}
              </div>}
            </CheckoutSection>
            <CheckoutSection id="cart-payment-heading" title={t('cart.payment.title')}>
              <PaymentMethodSelector value={state.paymentMethod} onChange={state.setPaymentMethod} acceptsCard={!!cart.store?.acceptsCardPayments} disabled={busy || state.redirecting} />
            </CheckoutSection>
          </div>

          {/* Desktop: one sticky summary card holding the CTA. Mobile: `contents`, so the CTA bar sticks to the bottom of the whole cart. */}
          <div className="contents lg:sticky lg:top-28 lg:block lg:rounded-2xl lg:bg-canvas lg:p-6 lg:shadow-l2">
            <section className="rounded-2xl bg-canvas p-4 md:p-6 lg:rounded-none lg:p-0" aria-labelledby="cart-summary-heading">
              <h2 id="cart-summary-heading" className="text-title-small font-bold">{t('cart.summaryTitle')}</h2>
              {cart.store && <p className="mt-2 text-sm text-body"><span className="font-medium text-text">{cart.store.name}</span> · {state.mode === 'DELIVERY' ? t('cart.deliveryRequirements', { fee: formatMoney(cart.store.deliveryFee, i18n.language), threshold: cart.store.freeDeliveryThreshold == null ? t('cart.noFreeDelivery') : formatMoney(cart.store.freeDeliveryThreshold, i18n.language) }) : t('cart.pickupRequirements')}</p>}
              {quote && <dl className="mt-4 grid gap-2 border-t border-canvas-soft pt-4">
                <SummaryRow label={t('cart.subtotal')} value={formatMoney(quote.subtotal, i18n.language)} />
                {state.mode === 'DELIVERY' && <SummaryRow label={t('cart.deliveryFeeLabel')} value={formatMoney(quote.deliveryFee, i18n.language)} />}
                <div className="mt-2 border-t border-canvas-soft pt-3"><SummaryRow strong label={t('cart.total')} value={formatMoney(quote.total, i18n.language)} /></div>
              </dl>}
              {cart.quote && !quote && <p role="status" className="mt-4 text-sm text-body">{t('cart.requoteForMode')}</p>}
              {cart.quoteError && <p role="alert" className="notice notice-negative mt-4">{t('cart.quoteFailed')}</p>}
              {state.reviewed && <p role="status" className={`notice mt-4 ${ready ? 'notice-positive' : 'notice-warning'}`}>{t(ready ? 'cart.reviewed' : 'cart.needsReview')}</p>}
              {state.redirecting && <p role="status" className="notice mt-4 bg-canvas-soft">{t('cart.redirecting')}</p>}
              {state.checkoutError && <CheckoutErrorNotice error={state.checkoutError} />}
            </section>
            <div className="sticky bottom-0 z-10 -mx-4 grid gap-2 border-t border-canvas-soft bg-canvas px-4 py-3 shadow-l2 md:-mx-8 md:px-8 lg:static lg:mx-0 lg:mt-6 lg:border-0 lg:p-0 lg:shadow-none">
              {message('quote')}
              <div className="flex flex-col gap-2 sm:flex-row-reverse lg:flex-col">
                {state.reviewed && <button type="button" className="btn-primary btn-lg flex-1" disabled={state.redirecting} aria-disabled={busy || undefined} aria-busy={busy || state.redirecting} onClick={confirmOrder}>{t(state.paymentMethod === 'CARD' ? 'cart.checkoutCard' : 'cart.checkout')}</button>}
                <button id={FIX_ID.quote} aria-describedby={describedBy('quote')} type="button" className={`${state.reviewed ? 'btn-secondary' : 'btn-primary btn-lg'} flex-1`} disabled={busy} onClick={state.review}>{t('cart.review')}</button>
              </div>
            </div>
          </div>
        </div>}
      </div>
    </section>
  )
}
