import { ServerError } from '@apollo/client/errors'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { errorCodes, errorKey, errorMessage } from '../graphql/errors'

/** A failure we have no precise text for: an unknown API code, an HTTP error or an answer that makes no sense. */
function isUnexplained(error: unknown): boolean {
  const key = errorKey(error)
  // `fetch` rejects with a TypeError when there is no connection, and that one has its own text.
  return key === 'errors.UNKNOWN' || (key === 'errors.NETWORK' && !(error instanceof TypeError))
}

/** Faults of the server that do have a text: their details are still worth sending to support. */
const SERVER_FAULTS = ['errors.INTERNAL_SERVER_ERROR', 'errors.SERVICE_UNAVAILABLE']

/** What support needs to find the failure, and nothing else: no tokens, names, addresses or messages of the API. */
function errorDetails(error: unknown, operation: string, time: Date): string {
  const codes = errorCodes(error).filter(code => /^[A-Z0-9_]+$/.test(code))
  if (ServerError.is(error)) codes.push(`HTTP_${error.statusCode}`)
  return [`code: ${codes.join(', ') || 'UNKNOWN'}`, `operation: ${operation}`, `time: ${time.toISOString()}`].join('\n')
}

/** "Copy error details", for a failure the person cannot solve alone; nothing for the rest. */
export function CopyErrorDetails({ error, operation }: { error: unknown; operation: string }) {
  const { t } = useTranslation()
  const [time] = useState(() => new Date())
  const [copied, setCopied] = useState<'copied' | 'copyFailed'>()
  if (!isUnexplained(error) && !SERVER_FAULTS.includes(errorKey(error))) return null

  async function copy() {
    setCopied(undefined)
    try {
      await navigator.clipboard.writeText(errorDetails(error, operation, time))
      setCopied('copied')
    } catch {
      setCopied('copyFailed')
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4">
      <button type="button" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" onClick={() => void copy()}>{t('common.copyError')}</button>
      <span role="status">{copied && t(`common.${copied}`)}</span>
    </div>
  )
}

interface ErrorNoticeProps {
  error: unknown
  /** The GraphQL operation that failed, for the copied details. */
  operation: string
  /** What could not be done, before the reason. */
  title?: string
  /** Text for a failure without a precise one. */
  fallback?: string
  onRetry?: () => void
  className?: string
}

/** What failed, in at most two sentences, with what to do next: retry and, if it makes no sense, copy the details. */
export function ErrorNotice({ error, operation, title, fallback, onRetry, className = '' }: ErrorNoticeProps) {
  const { t } = useTranslation()
  return (
    <div className={`notice notice-negative ${className}`}>
      <p role="alert">{title && <strong className="block">{title}</strong>}{fallback && isUnexplained(error) ? fallback : errorMessage(error)}</p>
      <div className="flex flex-wrap items-center gap-x-4">
        {onRetry && <button type="button" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" onClick={onRetry}>{t('common.retry')}</button>}
        <CopyErrorDetails error={error} operation={operation} />
      </div>
    </div>
  )
}
