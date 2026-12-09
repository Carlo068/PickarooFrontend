import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode, useState } from 'react'
import { expect, it, vi } from 'vitest'
import { ConfirmDialog } from './ConfirmDialog'

function Screen() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Open</button>
      {open && <ConfirmDialog title="Delete Home?" text="It cannot be undone." confirmLabel="Delete address" cancelLabel="Cancel" onCancel={() => setOpen(false)} onConfirm={() => setOpen(false)} />}
    </>
  )
}

it('gives the focus back to what opened it, also when React runs the effects twice', async () => {
  const user = userEvent.setup()
  render(<StrictMode><Screen /></StrictMode>)
  const opener = screen.getByRole('button', { name: 'Open' })
  // As in a browser: nothing outside an open modal dialog can take the focus.
  vi.spyOn(opener, 'focus').mockImplementation(() => {
    if (!document.querySelector('dialog')) HTMLElement.prototype.focus.call(opener)
  })
  await user.click(opener)
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(opener).toHaveFocus()
})
