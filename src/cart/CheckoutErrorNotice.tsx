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
function errorDetails(error: unknown, time: Date): string {
  const codes = errorCodes(error).filter(code => /^[A-Z0-9_]+$/.test(code))
  if (ServerError.is(error)) codes.push(`HTTP_${error.statusCode}`)
  return [`code: ${codes.join(', ') || 'UNKNOWN'}`, 'operation: SubmitShopperCheckout', `time: ${time.toISOString()}`].join('\n')
}

/** Why the order was not placed, in at most two sentences: what happened and what to do next. */
export function CheckoutErrorNotice({ error }: { error: Error }) {
  const { t } = useTranslation()
  const [time] = useState(() => new Date())
  const [copied, setCopied] = useState<'copied' | 'copyFailed'>()
  const unexplained = isUnexplained(error)

  async function copy() {
    setCopied(undefined)
    try {
      await navigator.clipboard.writeText(errorDetails(error, time))
      setCopied('copied')
    } catch {
      setCopied('copyFailed')
    }
  }

  return (
    <div className="notice notice-negative mt-4">
      <p role="alert">{unexplained ? t('cart.checkoutFailed') : errorMessage(error)}</p>
      {(unexplained || SERVER_FAULTS.includes(errorKey(error))) && <div className="mt-2 flex flex-wrap items-center gap-x-4">
        <button type="button" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" onClick={() => void copy()}>{t('cart.copyError')}</button>
        <span role="status">{copied && t(`cart.${copied}`)}</span>
      </div>}
    </div>
  )
}
