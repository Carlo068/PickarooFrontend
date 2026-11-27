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
          <button type="button" disabled={busy || line.quantity <= 1} aria-label={t('cart.less', { name: line.name })} onClick={() => state.change(id, line.quantity - 1)}>−</button>
          <span>{line.quantity}</span>
          <button type="button" disabled={busy} aria-label={t('cart.more', { name: line.name })} onClick={() => state.change(id, line.quantity + 1)}>+</button>
          <button type="button" disabled={busy} aria-label={t('cart.removeNamed', { name: line.name })} onClick={() => state.remove(id)}>{t('cart.remove')}</button>
        </li>
      })}</ul>
      {cart?.quote && <p className="font-bold">Total {formatMoney(cart.quote.total, i18n.language)}</p>}
    </section>
  )
}
