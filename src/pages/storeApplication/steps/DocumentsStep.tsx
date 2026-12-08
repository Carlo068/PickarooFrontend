import { useApolloClient } from '@apollo/client/react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDateTime } from '../../../format'
import { documentErrorMessage } from '../../../storeApplication/errors'
import type { ApplicationView } from '../../../storeApplication/form'
import { DOCUMENT_CONTENT_TYPES, documentPath, removeDocument, uploadDocument } from '../../../storeApplication/uploads'
import type { DocumentSlot } from '../../../storeApplication/uploads'
import { buttonClass, inputClass, useFieldA11y } from '../fieldContext'
import { FieldGroup } from '../fields'

interface DocumentsStepProps {
  view: ApplicationView | null
  token: string
  branchNames: string[]
  /** The application after an upload or removal (only its documents change). */
  onApplied: (view: ApplicationView) => void
  /** +1 when an upload or removal starts, -1 when it ends: the page blocks leaving the step meanwhile. */
  onBusyChange: (delta: 1 | -1) => void
}

const FORMAT_LABELS: Record<string, string> = { 'application/pdf': 'PDF', 'image/jpeg': 'JPG', 'image/png': 'PNG' }
const megabytes = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(bytes < 1024 * 1024 ? 2 : 1)} MB`

function DocumentRow({ slot, token, branchName, onApplied, onBusyChange }: { slot: DocumentSlot; token: string; branchName: string | null } & Pick<DocumentsStepProps, 'onApplied' | 'onBusyChange'>) {
  const { t, i18n } = useTranslation()
  const client = useApolloClient()
  const path = documentPath(slot)
  const field = useFieldA11y(path)
  const issuedField = useFieldA11y(`${path}.issuedOn`, t('storeApplication.documents.issuedOnHint'))
  const [issuedOn, setIssuedOn] = useState(slot.issuedOn ?? '')
  const [progress, setProgress] = useState<{ phase: 'uploading' | 'verifying'; percent: number } | null>(null)
  const [removing, setRemoving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // The chosen file's name is shown here only; it is never sent anywhere.
  const [fileName, setFileName] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const name = t(`storeApplication.documentKinds.${slot.kind}`) + (branchName ? ` · ${branchName}` : '')
  const busy = progress !== null || removing
  const uploaded = slot.status === 'UPLOADED'
  const needsDate = slot.kind === 'TAX_STATUS_CERTIFICATE'
  const localErrorId = `${field.id}-upload-error`

  async function upload(file: File) {
    setError(null)
    onBusyChange(1)
    try {
      const next = await uploadDocument({ client, token, slot, file, issuedOn, onProgress: setProgress })
      setFileName(file.name)
      field.clear()
      issuedField.clear()
      onApplied(next)
    } catch (cause) {
      setError(documentErrorMessage(cause))
    } finally {
      setProgress(null)
      onBusyChange(-1)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  async function remove() {
    setError(null)
    setRemoving(true)
    onBusyChange(1)
    try {
      onApplied(await removeDocument(client, token, slot))
      setFileName(null)
    } catch (cause) {
      setError(documentErrorMessage(cause))
    } finally {
      setRemoving(false)
      onBusyChange(-1)
    }
  }

  const describedBy = [field.inputProps['aria-describedby'], error ? localErrorId : null, `${field.id}-status`].filter(Boolean).join(' ')
  return <li className="flex flex-col gap-2 py-3">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <span className="font-semibold">{name}</span>
      <span className="text-sm text-(--pickaroo-muted)">{t(slot.required ? 'storeApplication.documents.required' : 'storeApplication.documents.optional')}</span>
    </div>
    <p id={`${field.id}-status`} className="text-sm">
      {uploaded
        ? t('storeApplication.documents.uploadedDetails', {
          format: FORMAT_LABELS[slot.contentType ?? ''] ?? '', size: slot.bytes ? megabytes(slot.bytes) : '',
          date: slot.uploadedAt ? formatDateTime(slot.uploadedAt, i18n.language) : '',
        })
        : t('storeApplication.documentStatus.MISSING')}
      {uploaded && fileName && <span className="text-(--pickaroo-muted)"> · {fileName}</span>}
    </p>
    {needsDate && <div className="flex flex-col gap-1">
      <label htmlFor={issuedField.id}>{t('storeApplication.documents.issuedOn')}</label>
      <input {...issuedField.inputProps} type="date" className={`${inputClass} sm:w-56`} value={issuedOn} disabled={busy}
        onChange={e => { issuedField.clear(); setIssuedOn(e.target.value) }} />
      <small id={issuedField.hintId ?? undefined} className="text-(--pickaroo-muted)">{t('storeApplication.documents.issuedOnHint')}</small>
      {issuedField.message && <small id={issuedField.errorId ?? undefined} className="text-red-700">{issuedField.message}</small>}
    </div>}
    <div className="flex flex-col gap-1">
      <label htmlFor={field.id}>{t(uploaded ? 'storeApplication.documents.replace' : 'storeApplication.documents.choose', { document: name })}</label>
      <input ref={inputRef} id={field.id} type="file" accept={DOCUMENT_CONTENT_TYPES.join(',')} disabled={busy} className="max-w-full text-sm"
        aria-invalid={field.inputProps['aria-invalid'] ?? (error ? true : undefined)} aria-describedby={describedBy}
        onChange={e => { const file = e.target.files?.[0]; if (file) void upload(file) }} />
      {field.message && <small id={field.errorId ?? undefined} className="text-red-700">{field.message}</small>}
    </div>
    {progress && <div role="status" className="flex items-center gap-2 text-sm">
      <progress max={100} value={progress.percent} aria-label={t('storeApplication.documents.progressLabel', { document: name })} />
      <span>{t(progress.phase === 'uploading' ? 'storeApplication.documents.uploading' : 'storeApplication.documents.verifying', { percent: progress.percent })}</span>
    </div>}
    {error && <p id={localErrorId} role="alert" className="text-sm text-red-700">{error}</p>}
    {uploaded && <button type="button" className={`${buttonClass} self-start`} disabled={busy} onClick={() => void remove()}>
      {t(removing ? 'storeApplication.documents.removing' : 'storeApplication.documents.remove', { document: name })}
    </button>}
  </li>
}

/** The documents the API asks for (its slots: which exist and which are required depend on the person type, ID type and branches). */
export default function DocumentsStep({ view, token, branchNames, onApplied, onBusyChange }: DocumentsStepProps) {
  const { t } = useTranslation()
  const slots = view?.documents ?? []
  return <FieldGroup legend={t('storeApplication.documents.legend')} description={t('storeApplication.documents.help')}>
    {slots.length === 0
      ? <p className="text-sm text-(--pickaroo-muted)">{t('storeApplication.documents.none')}</p>
      : <ul className="flex flex-col divide-y divide-(--pickaroo-border)">
        {slots.map(slot => <DocumentRow key={documentPath(slot)} slot={slot} token={token} onApplied={onApplied} onBusyChange={onBusyChange}
          branchName={slot.branchIndex === null || slot.branchIndex === undefined ? null : branchNames[slot.branchIndex] ?? t('storeApplication.branches.branchLegend', { number: slot.branchIndex + 1 })} />)}
      </ul>}
  </FieldGroup>
}
