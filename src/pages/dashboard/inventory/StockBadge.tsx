import { useTranslation } from 'react-i18next'
import { isLowStock, isOutOfStock } from '../../../dashboard/inventory/stock'

/** "Out of stock" at zero, "Low stock" up to the threshold, nothing otherwise. The text says it; colour is never the only cue. */
function StockBadge({ stock }: { stock: number }) {
  const { t } = useTranslation()
  if (!isLowStock(stock)) return null
  const out = isOutOfStock(stock)
  return (
    <span
      className={`badge ${out ? 'badge-negative' : 'badge-warning'}`}
    >
      {out ? t('inventory.outOfStock') : t('inventory.lowStock')}
    </span>
  )
}

export default StockBadge
