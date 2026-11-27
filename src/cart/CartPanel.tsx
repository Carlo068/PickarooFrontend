import { useTranslation } from 'react-i18next'
import { formatMoney } from '../format'
import { errorMessage } from '../graphql/errors'
import type { useShopperCart } from './useShopperCart'

export function CartPanel({ state }: { state: ReturnType<typeof useShopperCart> }) {
  const { t, i18n } = useTranslation()
  const { cart, busy, error } = state
  const lines = cart?.items.filter(line => line.available).map(line => ({
    productId: line.product?.id, packageId: line.package?.id,
    name: line.product?.name ?? line.package?.name, quantity: line.quantity,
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
        return <li key={line.productId ? 'product-' + line.productId : 'package-' + line.packageId} className="flex flex-wrap items-center gap-3 py-2">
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
      {cart?.store && <p>{cart.store.name}</p>}
      {cart?.quoteError && <p role="alert">{t('cart.quoteFailed')}</p>}
      {cart?.quote && <p className="font-bold">Total {formatMoney(cart.quote.total, i18n.language)}</p>}
      {!!cart?.itemCount && <button type="button" className="btn-brand" disabled={busy} onClick={state.review}>{t('cart.review')}</button>}
      {state.reviewed && <p role="status">{t(ready ? 'cart.reviewed' : 'cart.needsReview')}</p>}
    </section>
  )
}
