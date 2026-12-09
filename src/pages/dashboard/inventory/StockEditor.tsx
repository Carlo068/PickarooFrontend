import { useTranslation } from 'react-i18next'
import { MAX_STOCK, parseStock } from '../../../dashboard/inventory/stock'
import type { RowStatus } from '../../../dashboard/inventory/useStockEditor'
import type { ProductRow } from '../../../dashboard/inventory/useStoreProducts'
import { CopyErrorDetails } from '../../../components/ErrorNotice'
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

const STEP = 'inline-flex size-11 items-center justify-center rounded-lg border border-control bg-canvas text-base font-medium hover:bg-canvas-soft disabled:cursor-not-allowed disabled:border-transparent disabled:bg-canvas-soft disabled:text-muted'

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
      <fieldset className="flex min-w-0 flex-wrap items-center gap-2" disabled={status.saving}>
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
          className={`min-h-11 w-20 rounded-lg border bg-canvas px-2 py-1 text-center tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${
            invalid ? 'border-negative' : 'border-control'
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
        <button className="btn-secondary" type="submit" aria-label={t('inventory.saveFor', { name: row.name })} disabled={!changed || invalid}>
          {status.saving ? t('inventory.saving') : t('inventory.save')}
        </button>
      </fieldset>
      {invalid && (
        <p id={hintId} className="text-sm text-negative">{t('inventory.invalid')}</p>
      )}
      {serverChanged && (
        <p role="note" className="flex flex-wrap items-center gap-2 text-sm text-text">
          <span>{t('inventory.serverChanged', { stock: row.stock })}</span>
          <button
            className="btn-text"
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
        <div className="text-sm text-negative">
          <p role="alert">{t('inventory.saveError')}: {errorMessage(status.error)}</p>
          <CopyErrorDetails error={status.error} operation="SetProductStock" />
        </div>
      )}
      <span role="status" className="min-h-5 text-sm font-medium text-positive-ink">{status.saved ? t('inventory.saved') : ''}</span>
    </form>
  )
}

export default StockEditor
