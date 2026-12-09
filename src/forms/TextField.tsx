import type { ComponentProps } from 'react'
import { FieldError } from './FieldError'

/** A text input with its label above and, when there is one, its problem below. */
export function TextField({ id, label, error, ...input }: { id: string; label: string; error?: string } & Omit<ComponentProps<'input'>, 'id' | 'className'>) {
  const errorId = `${id}-error`
  return (
    <div className="grid min-w-0 gap-2">
      <label className="text-sm font-medium" htmlFor={id}>{label}</label>
      <input id={id} className="form-control" aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined} {...input} />
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  )
}
