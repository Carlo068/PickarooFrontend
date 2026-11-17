import type { ReactNode } from 'react'

/**
 * Placeholder auth guard for the dashboard routes.
 * PIC-86 replaces this pass-through with a real check (redirect to /login when there is no session).
 */
function RequireAuth({ children }: { children: ReactNode }) {
  return <>{children}</>
}

export default RequireAuth
