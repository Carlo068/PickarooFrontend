// Document upload of the store application (PIC-145 API):
//   1. requestStoreApplicationUpload → a 10-minute ticket (uploadUrl + signed fields);
//   2. POST multipart/form-data straight to the storage (Cloudinary) with the fields unchanged and the file in `file`;
//   3. confirmStoreApplicationUpload, retried with backoff while the API answers NOT_UPLOADED.
// The file name never leaves the browser: the file goes as a renamed copy with the same bytes and type.
import type { ApolloClient } from '@apollo/client'
import { useFragment as unmask } from '../gql'
import type { StoreApplicationDocumentKind } from '../gql/graphql'
import { errorExtensions } from '../graphql/errors'
import type { ApplicationView } from './form'
import {
  ConfirmStoreApplicationUploadMutation, RemoveStoreApplicationDocumentMutation, RequestStoreApplicationUploadMutation, StoreApplicationView,
} from './operations'

export const DOCUMENT_CONTENT_TYPES = ['application/pdf', 'image/jpeg', 'image/png'] as const
export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024
export const TAX_CERTIFICATE_MAX_AGE_DAYS = 90
/** Waits between confirmation attempts while the storage has not received the file yet. */
export const CONFIRM_BACKOFF_MS = [500, 1000, 2000, 4000]

export type DocumentSlot = ApplicationView['documents'][number]

/** API path of a document (`documents.ID_FRONT`, `documents.SANITARY_PERMIT[0]`), as in APPLICATION_INCOMPLETE. */
export const documentPath = (slot: { kind: string; branchIndex?: number | null }) =>
  `documents.${slot.kind}${slot.branchIndex === null || slot.branchIndex === undefined ? '' : `[${slot.branchIndex}]`}`

/** A problem found before or during the upload; `code` is an API error code or a local one (UPLOAD_FAILED). */
export class UploadError extends Error {
  readonly code: string
  constructor(code: string) {
    super(code)
    this.code = code
  }
}

/** Local checks that mirror the API: type, size and the tax certificate's issue date (real, not future, ≤ 90 days). */
export function localUploadProblem(slot: { kind: string }, file: { type: string; size: number }, issuedOn: string, now = new Date()): string | null {
  if (!(DOCUMENT_CONTENT_TYPES as readonly string[]).includes(file.type)) return 'INVALID_DOCUMENT_TYPE'
  if (file.size < 1 || file.size > DOCUMENT_MAX_BYTES) return 'DOCUMENT_TOO_LARGE'
  if (slot.kind === 'TAX_STATUS_CERTIFICATE') {
    if (!issuedOn) return 'ISSUED_ON_REQUIRED'
    const issued = Date.parse(`${issuedOn}T00:00:00Z`)
    const today = now.toISOString().slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(issuedOn) || Number.isNaN(issued) || issuedOn > today) return 'ISSUED_ON_INVALID'
    if (Math.floor((now.getTime() - issued) / 86_400_000) > TAX_CERTIFICATE_MAX_AGE_DAYS) return 'DOCUMENT_EXPIRED'
  }
  return null
}

/** POSTs the form to the storage, reporting progress (0-100). Resolves on a 2xx answer. */
export function postToStorage(url: string, form: FormData, onProgress: (percent: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('POST', url)
    request.upload.onprogress = event => { if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100)) }
    request.onload = () => (request.status >= 200 && request.status < 300 ? resolve() : reject(new UploadError('UPLOAD_FAILED')))
    request.onerror = () => reject(new UploadError('UPLOAD_FAILED'))
    request.send(form)
  })
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

interface UploadOptions {
  client: ApolloClient
  token: string
  slot: { kind: string; branchIndex: number | null }
  file: File
  issuedOn?: string
  onProgress?: (state: { phase: 'uploading' | 'verifying'; percent: number }) => void
  backoffMs?: number[]
  post?: typeof postToStorage
}

/** Uploads one document and returns the application with the slot UPLOADED. Throws `UploadError` or the API error. */
export async function uploadDocument({ client, token, slot, file, issuedOn, onProgress = () => {}, backoffMs = CONFIRM_BACKOFF_MS, post = postToStorage }: UploadOptions): Promise<ApplicationView> {
  const local = localUploadProblem(slot, file, issuedOn ?? '')
  if (local) throw new UploadError(local)
  const ticketResult = await client.mutate({
    mutation: RequestStoreApplicationUploadMutation,
    variables: {
      token, kind: slot.kind as StoreApplicationDocumentKind, branchIndex: slot.branchIndex, contentType: file.type, size: file.size,
      issuedOn: slot.kind === 'TAX_STATUS_CERTIFICATE' ? issuedOn : null,
    },
    fetchPolicy: 'no-cache',
  })
  const ticket = ticketResult.data?.requestStoreApplicationUpload
  if (!ticket) throw new UploadError('UPLOAD_FAILED')
  if (file.size > ticket.maxBytes) throw new UploadError('DOCUMENT_TOO_LARGE')

  const form = new FormData()
  for (const field of ticket.fields) form.append(field.name, field.value)
  // Same bytes and type, neutral name: the original file name is never sent.
  form.append('file', file.slice(0, file.size, file.type), 'document')
  onProgress({ phase: 'uploading', percent: 0 })
  await post(ticket.uploadUrl, form, percent => onProgress({ phase: 'uploading', percent }))
  onProgress({ phase: 'verifying', percent: 100 })

  const expiresAt = Date.parse(ticket.expiresAt)
  for (let attempt = 0; ; attempt += 1) {
    try {
      const confirmed = await client.mutate({ mutation: ConfirmStoreApplicationUploadMutation, variables: { token, uploadId: ticket.uploadId }, fetchPolicy: 'no-cache' })
      const view = unmask(StoreApplicationView, confirmed.data?.confirmStoreApplicationUpload)
      if (!view) throw new UploadError('UPLOAD_FAILED')
      return view
    } catch (cause) {
      const [first] = errorExtensions(cause)
      const notYet = first?.code === 'UPLOAD_VERIFICATION_FAILED' && first.reason === 'NOT_UPLOADED'
      const delay = backoffMs[attempt]
      if (!notYet || delay === undefined || Date.now() + delay >= expiresAt) throw cause
      await wait(delay)
    }
  }
}

export async function removeDocument(client: ApolloClient, token: string, slot: { kind: string; branchIndex: number | null }): Promise<ApplicationView> {
  const result = await client.mutate({
    mutation: RemoveStoreApplicationDocumentMutation,
    variables: { token, kind: slot.kind as StoreApplicationDocumentKind, branchIndex: slot.branchIndex },
    fetchPolicy: 'no-cache',
  })
  const view = unmask(StoreApplicationView, result.data?.removeStoreApplicationDocument)
  if (!view) throw new UploadError('UPLOAD_FAILED')
  return view
}
