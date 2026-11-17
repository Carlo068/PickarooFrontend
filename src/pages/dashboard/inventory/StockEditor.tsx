import { useTranslation } from 'react-i18next'
import { MAX_STOCK, parseStock } from '../../../dashboard/inventory/stock'
import type { RowStatus } from '../../../dashboard/inventory/useStockEditor'
import type { ProductRow } from '../../../dashboard/inventory/useStoreProducts'
import { errorMessage } from '../../../graphql/errors'

export interface StockEditorProps {
  row: ProductRow
  /** The unsaved text, or undefined when the row shows its saved stock. */
  draft: string | undefined
  /** The stock the draft started from; when the row's stock is no longer that, the server changed under the edit. */
  base: number | undefined
  status: RowStatus
  onChange: (text: string) => void
  onSave: () => void
  onRevert: () => void
}

// 44px square below the table breakpoint (xl, as in InventoryPage) so a thumb can hit it.
const STEP = 'inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-(--pickaroo-border) bg-(--pickaroo-panel) px-2.5 py-1 text-base font-bold xl:min-h-0 xl:min-w-0 hover:border-(--pickaroo-orange) disabled:cursor-not-allowed disabled:opacity-55'

/**
 * One product's stock editor: a number input with - / + steppers and "Save". Save enables only for a changed, valid
 * value; Enter saves and Escape goes back to the saved stock. The row is disabled while it saves and keeps the edit
 * when the save fails.
 */
function StockEditor({ row, draft, base, status, onChange, onSave, onRevert }: StockEditorProps) {
  const { t } = useTranslation()
  const text = draft ?? String(row.stock)
  const parsed = parseStock(text)
  const invalid = parsed === null
  const changed = text !== String(row.stock)
  const serverChanged = draft !== undefined && base !== undefined && base !== row.stock && changed
  const hintId = `stock-hint-${row.id}`

  const step = (delta: number) => onChange(String(Math.min(MAX_STOCK, Math.max(0, (parsed ?? row.stock) + delta))))

  return (
    <form
      className="flex flex-col gap-1"
      onSubmit={(event) => {
        event.preventDefault()
        if (changed && !invalid && !status.saving) onSave()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          onRevert()
        }
      }}
    >
      <fieldset className="flex min-w-0 flex-wrap items-center gap-1.5" disabled={status.saving}>
        <button
          className={STEP}
          type="button"
          aria-label={t('inventory.decrease', { name: row.name })}
          disabled={(parsed ?? row.stock) <= 0}
          onClick={() => step(-1)}
        >
          −
        </button>
        <input
          className={`w-20 rounded-lg border bg-(--pickaroo-panel) px-2 py-1 text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${
            invalid ? 'border-red-600' : 'border-(--pickaroo-border)'
          }`}
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          value={text}
          aria-label={t('inventory.stockOf', { name: row.name })}
          aria-invalid={invalid}
          aria-describedby={invalid ? hintId : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
        <button className={STEP} type="button" aria-label={t('inventory.increase', { name: row.name })} onClick={() => step(1)}>
          +
        </button>
        <button className="btn-primary" type="submit" aria-label={t('inventory.saveFor', { name: row.name })} disabled={!changed || invalid}>
          {status.saving ? t('inventory.saving') : t('inventory.save')}
        </button>
      </fieldset>
      {invalid && (
        <p id={hintId} className="text-xs text-red-700">{t('inventory.invalid')}</p>
      )}
      {serverChanged && (
        <p role="note" className="flex flex-wrap items-center gap-2 text-xs text-amber-900">
          <span>{t('inventory.serverChanged', { stock: row.stock })}</span>
          <button
            className="font-semibold underline disabled:opacity-55"
            type="button"
            aria-label={t('inventory.useServerFor', { name: row.name })}
            disabled={status.saving}
            onClick={onRevert}
          >
            {t('inventory.useServer')}
          </button>
        </p>
      )}
      {status.error != null && (
        <p role="alert" className="text-xs text-red-700">{t('inventory.saveError')}: {errorMessage(status.error)}</p>
      )}
      <span role="status" className="min-h-4 text-xs font-semibold text-green-800">{status.saved ? t('inventory.saved') : ''}</span>
    </form>
  )
}

export default StockEditor
