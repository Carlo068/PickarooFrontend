import { useTranslation } from 'react-i18next'
import { ALL_STORES_VALUE } from './storeChoice'
import { useCurrentStore } from './useCurrentStore'

/** Header control for the working store: nothing, a plain name, or a dropdown depending on the options. */
function StoreSelector() {
  const { t } = useTranslation()
  const { stores, allStoresScope, scope, store, setStoreId, loading } = useCurrentStore()
  const optionCount = stores.length + (allStoresScope ? 1 : 0)

  if (optionCount === 0) return null
  if (optionCount === 1) {
    return (
      <span className="min-w-0 max-w-40 truncate text-sm" title={t('stores.label')}>
        {store ? store.name : t('stores.all')}
      </span>
    )
  }
  return (
    <select
      className="min-w-0 max-w-40 rounded-lg border border-(--pickaroo-border) bg-(--pickaroo-panel) px-2 py-1 text-sm text-(--pickaroo-onyx) disabled:opacity-60"
      aria-label={t('stores.label')}
      value={scope.kind === 'store' ? scope.id : ALL_STORES_VALUE}
      disabled={loading}
      onChange={(event) => setStoreId(event.target.value === ALL_STORES_VALUE ? null : event.target.value)}
    >
      {allStoresScope && <option value={ALL_STORES_VALUE}>{t('stores.all')}</option>}
      {stores.map((s) => (
        <option key={s.id} value={s.id}>{s.name}</option>
      ))}
    </select>
  )
}

export default StoreSelector
