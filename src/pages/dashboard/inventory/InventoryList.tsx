import { useTranslation } from 'react-i18next'
import type { useStockEditor } from '../../../dashboard/inventory/useStockEditor'
import type { ProductRow } from '../../../dashboard/inventory/useStoreProducts'
import { formatMoney } from '../../../format'
import Separator from '../orders/Separator'
import StockBadge from './StockBadge'
import StockEditor from './StockEditor'

interface InventoryListProps {
  rows: readonly ProductRow[]
  editor: ReturnType<typeof useStockEditor>
  /** Table (wide screens) or cards (phones). */
  asTable: boolean
}

/** The products as a table on wide screens and as cards on phones; each row carries its own stock editor. */
function InventoryList({ rows, editor, asTable }: InventoryListProps) {
  const { t, i18n } = useTranslation()
  const language = i18n.language

  const editorFor = (row: ProductRow) => (
    <StockEditor
      row={row}
      draft={editor.drafts[row.id]}
      base={editor.bases[row.id]}
      status={editor.status(row.id)}
      onChange={(text) => editor.setDraft(row.id, text, row.stock)}
      onSave={() => void editor.save(row.id)}
      onRevert={() => editor.revert(row.id)}
    />
  )
  const stockText = (row: ProductRow) => `${row.stock} ${t(`inventory.unit.${row.unit}`, { count: row.stock })}`
  const activeFlag = (row: ProductRow) => (
    <span className={row.isActive ? 'text-positive-ink' : 'text-body'}>
      {row.isActive ? t('inventory.active') : t('inventory.inactive')}
    </span>
  )

  if (!asTable) {
    return (
      <ul className="flex flex-col gap-3" aria-label={t('inventory.table')}>
        {rows.map((row) => (
          <li key={row.id} className="flex min-w-0 flex-col gap-2 rounded-2xl border border-line bg-canvas p-4">
            <span className="flex items-start justify-between gap-2">
              <span className="min-w-0 font-medium break-words">{row.name}</span>
              <span className="text-sm whitespace-nowrap">{activeFlag(row)}</span>
            </span>
            <span className="text-sm text-body">
              {row.category.name}<Separator />{t(`inventory.unit.${row.unit}`, { count: 1 })}<Separator />{formatMoney(row.price, language)}
            </span>
            <span className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-medium">{t('inventory.columns.stock')}: {stockText(row)}</span>
              <StockBadge stock={row.stock} />
            </span>
            {editorFor(row)}
          </li>
        ))}
      </ul>
    )
  }

  return (
    <div className="table-frame">
      <table className="data-table" aria-label={t('inventory.table')}>
        <thead>
          <tr>
            <th scope="col">{t('inventory.columns.product')}</th>
            <th scope="col">{t('inventory.columns.category')}</th>
            <th scope="col">{t('inventory.columns.unit')}</th>
            <th className="num" scope="col">{t('inventory.columns.price')}</th>
            <th scope="col">{t('inventory.columns.active')}</th>
            <th className="num" scope="col">{t('inventory.columns.stock')}</th>
            <th scope="col">{t('inventory.columns.edit')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="align-top">
              <th scope="row">{row.name}</th>
              <td>{row.category.name}</td>
              <td className="whitespace-nowrap">{t(`inventory.unit.${row.unit}`, { count: 1 })}</td>
              <td className="num">{formatMoney(row.price, language)}</td>
              <td className="whitespace-nowrap">{activeFlag(row)}</td>
              <td className="num">
                <span className="flex flex-col items-end gap-1">
                  <span className="font-medium">{stockText(row)}</span>
                  <StockBadge stock={row.stock} />
                </span>
              </td>
              <td>{editorFor(row)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default InventoryList
