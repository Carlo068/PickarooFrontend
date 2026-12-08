import { createContext, useContext } from 'react'
import { fieldId, ruleMessage } from '../../storeApplication/errors'
import type { FieldErrors } from '../../storeApplication/validation'

/** The current field errors, keyed by API path; every field reads its own and clears it when edited. */
export const ErrorsContext = createContext<{ errors: FieldErrors; clear: (path: string) => void }>({ errors: {}, clear: () => {} })

export const inputClass = 'w-full min-w-0 rounded-lg border border-(--pickaroo-border) bg-(--pickaroo-panel) px-3 py-2 outline-none focus:border-(--pickaroo-orange) aria-invalid:border-red-700'
export const buttonClass = 'rounded-lg border border-(--pickaroo-border) px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-(--pickaroo-orange) disabled:opacity-60'
export const primaryButtonClass = 'rounded-lg bg-(--pickaroo-orange) px-4 py-2 font-bold text-(--pickaroo-onyx) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--pickaroo-onyx) disabled:opacity-60'

/** id, aria-invalid and aria-describedby for the input of `path`, plus its error text. */
export function useFieldA11y(path: string, hint?: string) {
  const { errors, clear } = useContext(ErrorsContext)
  const error = errors[path]
  const id = fieldId(path)
  const hintId = hint ? `${id}-hint` : null
  const errorId = error ? `${id}-error` : null
  return {
    id,
    hintId,
    errorId,
    message: error ? ruleMessage(error) : null,
    clear: () => { if (error) clear(path) },
    inputProps: {
      id,
      'aria-invalid': error ? true : undefined,
      'aria-describedby': [hintId, errorId].filter(Boolean).join(' ') || undefined,
    },
  }
}
