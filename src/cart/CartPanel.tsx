import { useState } from 'react'
import { useQuery } from '@apollo/client/react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { formatMoney } from '../format'
import { errorMessage } from '../graphql/errors'
import { ShopperAddressesQuery } from '../graphql/operations'
import { PaymentMethodSelector } from './PaymentMethodSelector'
import type { useShopperCart } from './useShopperCart'
import { CatalogImage } from '../components/CatalogImage'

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
  return (
    <section id="carrito" className="storefront-inner py-6" aria-labelledby="cart-heading">
      <h2 id="cart-heading" className="text-2xl font-semibold">{t('navbar.cart')}</h2>
      {busy && <p role="status">{t('auth.loading')}</p>}
      {error && <div role="alert">{errorMessage(error)} <button type="button" disabled={busy} onClick={state.retry}>{t('catalog.retry')}</button></div>}
      {cart?.itemCount === 0 && <section className="mx-auto mt-6 grid max-w-xl justify-items-center rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) px-6 py-10 text-center" role="status" aria-labelledby="cart-empty-title">
        <span className="grid size-20 place-items-center rounded-full bg-(--pickaroo-surface) text-(--pickaroo-orange)">
          <svg viewBox="0 0 24 24" className="size-10" fill="currentColor" aria-hidden="true">
            <path d="M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2Zm10 0c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2ZM7.17 14.75l.03-.12.9-1.63h7.45c.75 0 1.4-.41 1.75-1.03l3.86-7.01A1 1 0 0 0 20.29 3H5.21l-.94-2H1v2h2l3.6 7.59-1.35 2.45A2 2 0 0 0 7 16h12v-2H7.42c-.14 0-.25-.11-.25-.25ZM6.16 5h12.43l-2.76 5H8.53L6.16 5Z" />
          </svg>
        </span>
        <h3 id="cart-empty-title" className="mt-5 text-xl font-semibold">{t('cart.empty')}</h3>
        <p className="mt-2 max-w-sm text-(--pickaroo-muted)">{t('cart.emptyHint')}</p>
        <Link className="btn-brand mt-5 inline-flex min-h-11 items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--pickaroo-orange)" to={{ pathname: '/', search: location.search, hash: 'catalogo' }}>{t('cart.emptyAction')}</Link>
      </section>}
      {cart?.itemCount !== 0 && <ul>{[...lines, ...(cart?.unavailable ?? [])].map(line => {
        const id = { productId: line.productId, packageId: line.packageId }
        const imageUrl = 'imageUrl' in line ? line.imageUrl : null
        return <li key={line.productId ? 'product-' + line.productId : 'package-' + line.packageId} className="cart-line flex flex-wrap items-center gap-3 py-2">
          <CatalogImage imageUrl={imageUrl} alt={line.name} className="cart-line-image" />
          <strong>{line.name}</strong>
          {'availableQuantity' in line && <span>{t('cart.reasons.' + line.reason)} {t('cart.unavailable', { count: line.availableQuantity })}</span>}
          {'availableQuantity' in line && line.availableQuantity > 0 && line.availableQuantity < line.quantity &&
            <button disabled={busy} onClick={() => state.change(id, line.availableQuantity)}>{t('cart.adjust', { count: line.availableQuantity })}</button>}
          <button type="button" disabled={busy || line.quantity <= 1} aria-label={t('cart.less', { name: line.name })} onClick={() => state.change(id, line.quantity - 1)}>−</button>
          <span>{line.quantity}</span>
          <button type="button" disabled={busy || 'availableQuantity' in line} aria-label={t('cart.more', { name: line.name })} onClick={() => state.change(id, line.quantity + 1)}>+</button>
          <button type="button" disabled={busy} aria-label={t('cart.removeNamed', { name: line.name })} onClick={() => state.remove(id)}>{t('cart.remove')}</button>
        </li>
      })}</ul>}
      {cart?.store && <p>{cart.store.name} · {state.mode === 'DELIVERY' ? t('cart.deliveryRequirements', { fee: formatMoney(cart.store.deliveryFee, i18n.language), threshold: cart.store.freeDeliveryThreshold == null ? t('cart.noFreeDelivery') : formatMoney(cart.store.freeDeliveryThreshold, i18n.language) }) : t('cart.pickupRequirements')}</p>}
      {cart?.quoteError && <p role="alert">{t('cart.quoteFailed')}</p>}
      {!!cart?.itemCount && <fieldset className="my-4 flex gap-4"><legend>{t('cart.fulfillment')}</legend>
        <label><input type="radio" name="order-mode" checked={state.mode === 'PICKUP'} onChange={() => state.setMode('PICKUP')} /> {t('cart.pickup')}</label>
        <label><input type="radio" name="order-mode" checked={state.mode === 'DELIVERY'} onChange={() => state.setMode('DELIVERY')} /> {t('cart.delivery')}</label>
      </fieldset>}
      {!!cart?.itemCount && <PaymentMethodSelector value={state.paymentMethod} onChange={state.setPaymentMethod} acceptsCard={!!cart.store?.acceptsCardPayments} disabled={busy || state.redirecting} />}
      {state.mode === 'DELIVERY' && !!cart?.itemCount && <div className="my-3">
        {addressesQuery.loading && <p role="status">{t('auth.loading')}</p>}
        {addressesQuery.error && <p role="alert">{errorMessage(addressesQuery.error)}</p>}
        {!addressesQuery.loading && !addresses.length && <p>{t('cart.noAddresses')} <Link className="font-medium text-(--pickaroo-orange) underline" to="/cuenta">{t('addresses.manage')}</Link></p>}
        {!!addresses.length && <label className="grid max-w-lg gap-1">{t('cart.address')}
          <select value={addressId} onChange={event => setSelectedAddressId(event.target.value)}>
            {addresses.map(address => <option key={address.id} value={address.id}>{address.label}: {address.street}, {address.city}</option>)}
          </select>
        </label>}
      </div>}
      {cart?.quote && cart.quote.mode !== state.mode && <p role="status">{t('cart.requoteForMode')}</p>}
      {cart?.quote && cart.quote.mode === state.mode && <div className="my-3">
        <p>{t('cart.subtotal')}: {formatMoney(cart.quote.subtotal, i18n.language)}</p>
        {state.mode === 'DELIVERY' && <p>{t('cart.deliveryFeeLabel')}: {formatMoney(cart.quote.deliveryFee, i18n.language)}</p>}
        <p className="font-medium">{t('cart.total')}: {formatMoney(cart.quote.total, i18n.language)}</p>
      </div>}
      {!!cart?.itemCount && <button type="button" className="btn-brand" disabled={busy} onClick={state.review}>{t('cart.review')}</button>}
      {state.reviewed && <p role="status">{t(ready ? 'cart.reviewed' : 'cart.needsReview')}</p>}
      {!!cart?.itemCount && state.reviewed && <button type="button" className="btn-brand mt-3" disabled={busy || state.redirecting || !ready || (state.mode === 'DELIVERY' && (!addressId || addressesQuery.loading || !!addressesQuery.error))} onClick={() => state.checkout(addressId)}>{t(state.paymentMethod === 'CARD' ? 'cart.checkoutCard' : 'cart.checkout')}</button>}
      {state.redirecting && <p role="status">{t('cart.redirecting')}</p>}
      {state.checkoutError && <p role="alert">{t('cart.checkoutFailed')} {errorMessage(state.checkoutError)}</p>}
      {state.completedOrder && (state.completedOrder.awaitingPayment
        ? <p role="status">{t('cart.awaitingPayment', { number: state.completedOrder.number })} <Link className="font-medium text-(--pickaroo-orange) underline" to={`/mis-pedidos/${state.completedOrder.id}`}>{t('cart.viewOrder')}</Link></p>
        : <p role="status">{t('cart.orderConfirmed', { number: state.completedOrder.number, total: formatMoney(state.completedOrder.total, i18n.language) })}</p>)}
    </section>
  )
}
