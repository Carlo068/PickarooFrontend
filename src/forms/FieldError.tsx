/** The problem of a field, under it. The field points here with `aria-describedby`. */
export function FieldError({ id, children }: { id: string; children: string }) {
  return <p id={id} className="text-sm text-negative">{children}</p>
}
