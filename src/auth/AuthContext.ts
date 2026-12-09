import { createContext } from 'react'
import type { LoginMutation, SessionQuery } from '../gql/graphql'
import type { MenuNode } from './menu'

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn'
export type AuthUser = NonNullable<SessionQuery['me']>
export type AuthAccess = SessionQuery['myAccess']

/** The session the API returns when it signs a user in (login and the invitation acceptances). */
export type SessionPayload = LoginMutation['login']

export interface AuthContextValue {
  status: AuthStatus
  user: AuthUser | null
  access: AuthAccess | null
  menu: MenuNode[]
  /** True while `status` is `loading` because the restore request could not reach the server (token kept). */
  unreachable: boolean
  /** True during the explicit sign-out redirect, so guards use plain `/login` without `next`. */
  explicitSignOut: boolean
  /** True when the last sign-out was forced by an expired session; read once by the login page. */
  sessionExpired: boolean
  clearSessionExpired: () => void
  /** Updates the in-memory session after the API confirms a profile edit. */
  updateUserProfile: (profile: Pick<AuthUser, 'id' | 'name' | 'email' | 'role'>) => void
  signIn: (email: string, password: string, signal?: AbortSignal) => Promise<void>
  /** Replaces the stored session (tokens and identity) with one the API just issued, as a sign-in would. */
  adoptSession: (payload: SessionPayload) => Promise<void>
  signOut: () => Promise<void>
  /** Repeats the session restore after `unreachable`. */
  retry: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
