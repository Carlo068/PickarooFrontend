import { useState } from 'react'
import { useQuery } from '@apollo/client/react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { formatMoney } from '../format'
import { errorMessage } from '../graphql/errors'
import { ShopperAddressesQuery } from '../graphql/operations'
import type { useShopperCart } from './useShopperCart'
import { CatalogImage } from '../components/CatalogImage'

export function CartPanel({ state }: { state: ReturnType<typeof useShopperCart> }) {
  const { t, i18n } = useTranslation()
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
      <h2 id="cart-heading" className="text-2xl font-bold">{t('navbar.cart')}</h2>
      {busy && <p role="status">{t('auth.loading')}</p>}
      {error && <div role="alert">{errorMessage(error)} <button type="button" disabled={busy} onClick={state.retry}>{t('catalog.retry')}</button></div>}
      {cart?.itemCount === 0 && <p>{t('cart.empty')}</p>}
      <ul>{[...lines, ...(cart?.unavailable ?? [])].map(line => {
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
      })}</ul>
      {cart?.store && <p>{cart.store.name} · {state.mode === 'DELIVERY' ? t('cart.deliveryRequirements', { fee: formatMoney(cart.store.deliveryFee, i18n.language), threshold: cart.store.freeDeliveryThreshold == null ? t('cart.noFreeDelivery') : formatMoney(cart.store.freeDeliveryThreshold, i18n.language) }) : t('cart.pickupRequirements')}</p>}
      {cart?.quoteError && <p role="alert">{t('cart.quoteFailed')}</p>}
      {!!cart?.itemCount && <fieldset className="my-4 flex gap-4"><legend>{t('cart.fulfillment')}</legend>
        <label><input type="radio" name="order-mode" checked={state.mode === 'PICKUP'} onChange={() => state.setMode('PICKUP')} /> {t('cart.pickup')}</label>
        <label><input type="radio" name="order-mode" checked={state.mode === 'DELIVERY'} onChange={() => state.setMode('DELIVERY')} /> {t('cart.delivery')}</label>
      </fieldset>}
      {state.mode === 'DELIVERY' && !!cart?.itemCount && <div className="my-3">
        {addressesQuery.loading && <p role="status">{t('auth.loading')}</p>}
        {addressesQuery.error && <p role="alert">{errorMessage(addressesQuery.error)}</p>}
        {!addressesQuery.loading && !addresses.length && <p>{t('cart.noAddresses')} <Link className="font-semibold text-(--pickaroo-orange) underline" to="/cuenta">{t('addresses.manage')}</Link></p>}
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
        <p className="font-bold">{t('cart.total')}: {formatMoney(cart.quote.total, i18n.language)}</p>
      </div>}
      {!!cart?.itemCount && <button type="button" className="btn-brand" disabled={busy} onClick={state.review}>{t('cart.review')}</button>}
      {state.reviewed && <p role="status">{t(ready ? 'cart.reviewed' : 'cart.needsReview')}</p>}
      {!!cart?.itemCount && state.reviewed && <button type="button" className="btn-brand mt-3" disabled={busy || !ready || (state.mode === 'DELIVERY' && (!addressId || addressesQuery.loading || !!addressesQuery.error))} onClick={() => state.checkout(addressId)}>{t('cart.checkout')}</button>}
      {state.checkoutError && <p role="alert">{t('cart.checkoutFailed')} {errorMessage(state.checkoutError)}</p>}
      {state.completedOrder && <p role="status">{t('cart.orderConfirmed', { number: state.completedOrder.number, total: formatMoney(state.completedOrder.total, i18n.language) })}</p>}
    </section>
  )
}
