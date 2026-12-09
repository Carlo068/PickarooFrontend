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
      <span className="block max-w-64 min-w-0 truncate text-sm font-medium">
        <span className="mr-1 font-normal text-body">{t('stores.label')}</span>
        {store ? store.name : t('stores.all')}
      </span>
    )
  }
  return (
    <select
      className="form-control w-auto max-w-48"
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
