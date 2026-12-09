import { useContext } from 'react'
import type { ReactNode } from 'react'
import { fieldId, ruleMessage } from '../../storeApplication/errors'
import { ErrorsContext, inputClass, useFieldA11y } from './fieldContext'

function Messages({ hint, hintId, errorId, message }: { hint?: string; hintId: string | null; errorId: string | null; message: string | null }) {
  return <>
    {hint && <p id={hintId ?? undefined} className="text-sm text-body">{hint}</p>}
    {message && <p id={errorId ?? undefined} className="text-sm text-negative">{message}</p>}
  </>
}

interface TextFieldProps {
  path: string
  label: string
  value: string
  onChange: (value: string) => void
  hint?: string
  type?: string
  inputMode?: 'text' | 'numeric' | 'decimal' | 'tel' | 'email' | 'url'
  autoComplete?: string
  maxLength?: number
  required?: boolean
  readOnly?: boolean
  multiline?: boolean
  className?: string
}

export function TextField({ path, label, value, onChange, hint, type = 'text', inputMode, autoComplete, maxLength, required, readOnly, multiline, className }: TextFieldProps) {
  const field = useFieldA11y(path, hint)
  const common = { ...field.inputProps, className: inputClass, value, required, readOnly, maxLength, autoComplete: autoComplete ?? 'off' }
  const change = (next: string) => { field.clear(); onChange(next) }
  return <div className={`flex min-w-0 flex-col gap-2 ${className ?? ''}`}>
    <label className="text-sm font-medium" htmlFor={field.id}>{label}{required && <span aria-hidden="true"> *</span>}</label>
    {multiline
      ? <textarea {...common} rows={3} onChange={e => change(e.target.value)} />
      : <input {...common} type={type} inputMode={inputMode} onChange={e => change(e.target.value)} />}
    <Messages hint={hint} hintId={field.hintId} errorId={field.errorId} message={field.message} />
  </div>
}

interface SelectFieldProps {
  path: string
  label: string
  value: string
  onChange: (value: string) => void
  options: ReadonlyArray<{ value: string; label: string }>
  placeholder: string
  hint?: string
  required?: boolean
  className?: string
}

export function SelectField({ path, label, value, onChange, options, placeholder, hint, required, className }: SelectFieldProps) {
  const field = useFieldA11y(path, hint)
  return <div className={`flex min-w-0 flex-col gap-2 ${className ?? ''}`}>
    <label className="text-sm font-medium" htmlFor={field.id}>{label}{required && <span aria-hidden="true"> *</span>}</label>
    <select {...field.inputProps} className={inputClass} value={value} required={required} onChange={e => { field.clear(); onChange(e.target.value) }}>
      <option value="">{placeholder}</option>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
    <Messages hint={hint} hintId={field.hintId} errorId={field.errorId} message={field.message} />
  </div>
}

export function CheckboxField({ path, label, checked, onChange, children }: { path: string; label: ReactNode; checked: boolean; onChange: (checked: boolean) => void; children?: ReactNode }) {
  const field = useFieldA11y(path)
  return <div className="flex flex-col gap-1">
    <div className="flex min-h-11 items-center gap-3">
      <input {...field.inputProps} type="checkbox" className="shrink-0" checked={checked} onChange={e => { field.clear(); onChange(e.target.checked) }} />
      <label className="flex-1 py-2" htmlFor={field.id}>{label}</label>
      {children}
    </div>
    <Messages hintId={null} errorId={field.errorId} message={field.message} />
  </div>
}

/** A group of related fields with its legend; `path` lets a group-level error (e.g. a list rule) show and take focus. */
export function FieldGroup({ legend, children, path, description }: { legend: string; children: ReactNode; path?: string; description?: string }) {
  const { errors } = useContext(ErrorsContext)
  const error = path ? errors[path] : undefined
  const id = path ? fieldId(path) : undefined
  const descriptionId = id && description ? `${id}-description` : undefined
  const errorId = id && error ? `${id}-error` : undefined
  return <fieldset id={id} tabIndex={error ? -1 : undefined} aria-invalid={error ? true : undefined}
    aria-describedby={[descriptionId, errorId].filter(Boolean).join(' ') || undefined}
    className="flex min-w-0 flex-col gap-4 rounded-2xl border border-canvas-soft p-4 outline-none md:p-6">
    <legend className="px-1 text-base font-bold">{legend}</legend>
    {description && <p id={descriptionId} className="text-sm text-body">{description}</p>}
    {error && <p id={errorId} className="notice notice-negative">{ruleMessage(error)}</p>}
    {children}
  </fieldset>
}
