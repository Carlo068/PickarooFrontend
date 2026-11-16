/** Minimal shape of the API's `Access`: guards read permissions, never role names. */
export interface AccessLike {
  permissions: readonly string[]
}

export function hasPermission(access: AccessLike | null, permission: string): boolean {
  return !!access && access.permissions.includes(permission)
}

export function hasAnyPermission(access: AccessLike | null, permissions: readonly string[]): boolean {
  return permissions.some((permission) => hasPermission(access, permission))
}

/** Dashboard access means holding at least one permission; plain customers hold none. */
export function hasDashboardAccess(access: AccessLike | null): boolean {
  return !!access && access.permissions.length > 0
}

/** A `next` target is safe only when it is an internal path: one leading slash, not `//host` or `/\host`. */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null
  // Control characters (tab, newline) are stripped by browsers inside URLs, which can turn `/\t/host` into `//host`.
  if ([...next].some((char) => char.charCodeAt(0) < 32)) return null
  return next
}

/** Where to send a user who just signed in (or opened /login while signed in). */
export function landingPath(access: AccessLike | null, next: string | null | undefined): string {
  return safeNextPath(next) ?? (hasDashboardAccess(access) ? '/app' : '/')
}
