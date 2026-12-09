import { createContext, useContext } from 'react'
import type { FocusEvent } from 'react'
import { validatesOnBlur } from '../../forms/blur'
import { fieldId, ruleMessage } from '../../storeApplication/errors'
import type { FieldErrors } from '../../storeApplication/validation'

/** The current field errors, keyed by API path; every field reads its own, clears it when edited and checks itself when left. */
export const ErrorsContext = createContext<{ errors: FieldErrors; clear: (path: string) => void; check: (path: string) => void }>({ errors: {}, clear: () => {}, check: () => {} })

export const inputClass = 'form-control'
export const buttonClass = 'btn-secondary'
export const primaryButtonClass = 'btn-primary'

/** id, aria-invalid and aria-describedby for the input of `path`, plus its error text. */
export function useFieldA11y(path: string, hint?: string) {
  const { errors, clear, check } = useContext(ErrorsContext)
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
      onBlur: (event: FocusEvent) => { if (validatesOnBlur(event)) check(path) },
      'aria-invalid': error ? true : undefined,
      'aria-describedby': [hintId, errorId].filter(Boolean).join(' ') || undefined,
    },
  }
}
