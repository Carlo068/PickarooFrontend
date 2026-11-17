import { useTranslation } from 'react-i18next'
import { limitingItem } from '../../../dashboard/inventory/stock'
import type { StorePackage } from '../../../dashboard/inventory/stock'

/** The store's packages with their derived stock and the component that limits each one. Read-only. */
function PackagesPanel({ packages }: { packages: readonly StorePackage[] }) {
  const { t } = useTranslation()
  return (
    <section className="flex flex-col gap-2" aria-labelledby="inventory-packages-title">
      <h2 id="inventory-packages-title" className="text-xl font-bold">{t('inventory.packages.title')}</h2>
      <p className="text-sm text-(--pickaroo-muted)">{t('inventory.packages.note')}</p>
      {packages.length === 0 ? (
        <p className="text-(--pickaroo-muted)">{t('inventory.packages.empty')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {packages.map((pkg) => {
            const limiting = limitingItem(pkg)
            return (
              <li key={pkg.id} className="flex min-w-0 flex-col gap-0.5 rounded-xl border border-(--pickaroo-border) bg-(--pickaroo-panel) px-3 py-2 text-sm">
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0 font-semibold break-words">
                    {pkg.name}
                    {!pkg.isActive && <span className="ml-2 font-normal text-(--pickaroo-muted)">({t('inventory.inactive')})</span>}
                  </span>
                  <span className="font-semibold whitespace-nowrap">{t('inventory.packages.available', { count: pkg.availableStock })}</span>
                </span>
                {limiting && (
                  <span className="text-xs text-(--pickaroo-muted)">
                    {t('inventory.packages.limitedBy', {
                      name: limiting.product.name,
                      stock: limiting.product.stock,
                      unit: t(`inventory.unit.${limiting.product.unit}`, { count: limiting.product.stock }),
                      needed: limiting.quantity,
                    })}
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export default PackagesPanel
