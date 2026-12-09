import type { FocusEvent } from 'react'

/**
 * Whether leaving a field validates it. Not on the way to a button or a link: the message would push it away from under
 * the pointer before the click, and a submit validates everything anyway.
 */
export function validatesOnBlur(event: FocusEvent): boolean {
  return !(event.relatedTarget instanceof Element && event.relatedTarget.closest('button, a'))
}
