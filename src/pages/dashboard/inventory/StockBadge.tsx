import { useTranslation } from 'react-i18next'
import { isLowStock, isOutOfStock } from '../../../dashboard/inventory/stock'

/** "Out of stock" at zero, "Low stock" up to the threshold, nothing otherwise. The text says it; colour is never the only cue. */
function StockBadge({ stock }: { stock: number }) {
  const { t } = useTranslation()
  if (!isLowStock(stock)) return null
  const out = isOutOfStock(stock)
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${
        out ? 'bg-red-100 text-red-900' : 'bg-amber-100 text-amber-900'
      }`}
    >
      {out ? t('inventory.outOfStock') : t('inventory.lowStock')}
    </span>
  )
}

export default StockBadge
