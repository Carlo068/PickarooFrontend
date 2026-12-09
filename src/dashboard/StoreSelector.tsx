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
      <span className="badge badge-neutral min-w-0 max-w-48 truncate text-sm" title={t('stores.label')}>
        {store ? store.name : t('stores.all')}
      </span>
    )
  }
  return (
    <select
      className="form-control min-h-10 w-auto max-w-48 rounded-full py-2 text-sm"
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
