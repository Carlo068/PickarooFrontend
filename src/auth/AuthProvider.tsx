import { useApolloClient } from '@apollo/client/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { clearCartDraft, dropForeignCartDraft } from '../cart/draft'
import { hasErrorCode } from '../graphql/errors'
import { LoginMutation, LogoutMutation, SessionQuery } from '../graphql/operations'
import { AuthContext } from './AuthContext'
import type { AuthAccess, AuthContextValue, AuthStatus, AuthUser, SessionPayload } from './AuthContext'
import type { MenuNode } from './menu'
import { onSessionExpired } from './sessionEvents'
import { clearRefreshToken, clearToken, getRefreshToken, getToken, isTokenExpired, saveSessionToken } from './tokenStorage'

interface AuthState {
  status: AuthStatus
  user: AuthUser | null
  access: AuthAccess | null
  menu: MenuNode[]
  unreachable: boolean
  explicitSignOut: boolean
}

const SIGNED_OUT: AuthState = { status: 'signedOut', user: null, access: null, menu: [], unreachable: false, explicitSignOut: false }
const LOADING: AuthState = { ...SIGNED_OUT, status: 'loading' }

function isProtectedPath(pathname: string): boolean {
  return pathname === '/app' || pathname.startsWith('/app/')
    || pathname === '/cuenta' || pathname.startsWith('/cuenta/')
    || pathname === '/carrito'
    || pathname === '/mis-pedidos' || pathname.startsWith('/mis-pedidos/')
}

/** Only the token is persisted. A missing or already expired token means signed out, with no request. */
function initialState(): AuthState {
  if (!getToken()) return SIGNED_OUT
  if (isTokenExpired() && !getRefreshToken()) {
    clearToken()
    return SIGNED_OUT
  }
  return LOADING
}

/** The single owner of session state. Screens use `useAuth()`; only `tokenStorage` touches the token. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useApolloClient()
  const navigate = useNavigate()
  const location = useLocation()
  const [state, setState] = useState<AuthState>(initialState)
  const [sessionExpired, setSessionExpired] = useState(false)
  // Bumped by every sign-in/out so a slower restore response cannot overwrite a newer state.
  const generation = useRef(0)
  const restoreStarted = useRef(false)
  const here = useRef(location)
  useEffect(() => {
    here.current = location
  })
  useEffect(() => {
    if (location.pathname !== '/login') return
    const timeout = window.setTimeout(() => {
      setState(current => current.explicitSignOut ? { ...current, explicitSignOut: false } : current)
    }, 0)
    return () => window.clearTimeout(timeout)
  }, [location.pathname])

  // The checkout choices kept in this tab belong to one user: they go with the session.
  const userId = state.user?.id
  useEffect(() => {
    if (state.status === 'signedOut') clearCartDraft()
    else if (userId) dropForeignCartDraft(userId)
  }, [state.status, userId])

  const dropCache = useCallback(() => {
    return client.clearStore().catch(() => undefined)
  }, [client])

  const restore = useCallback(async () => {
    const run = ++generation.current
    try {
      const { data } = await client.query({ query: SessionQuery, fetchPolicy: 'no-cache' })
      if (run !== generation.current) return
      if (!data?.me) {
        clearToken()
        setState(SIGNED_OUT)
        return
      }
      setState({ status: 'signedIn', user: data.me, access: data.myAccess, menu: data.myMenu, unreachable: false, explicitSignOut: false })
    } catch (error) {
      if (run !== generation.current) return
      if (hasErrorCode(error, 'UNAUTHENTICATED')) {
        clearToken()
        setState(SIGNED_OUT)
        // The public storefront stays public when a background request finds an expired token.
        setSessionExpired(isProtectedPath(here.current.pathname))
      } else {
        // Network or SERVICE_UNAVAILABLE: the session may still be fine, so keep the token and offer a retry.
        setState({ ...LOADING, unreachable: true })
      }
    }
  }, [client])

  useEffect(() => {
    if (state.status !== 'loading' || restoreStarted.current) return
    restoreStarted.current = true
    void restore()
  }, [state.status, restore])

  // The Apollo error link reports a dead session; it has already cleared the token.
  useEffect(
    () =>
      onSessionExpired(() => {
        generation.current++
        dropCache()
        setState(SIGNED_OUT)
        const { pathname, search } = here.current
        if (!isProtectedPath(pathname)) {
          setSessionExpired(false)
          return
        }
        setSessionExpired(true)
        navigate(`/login?next=${encodeURIComponent(pathname + search)}`, { replace: true })
      }),
    [dropCache, navigate],
  )

  // localStorage changes in another tab must invalidate stale in-memory identity and Apollo data.
  useEffect(() => {
    const syncOtherTabSession = (event: StorageEvent) => {
      if ((event.key !== 'pickaroo.token' && event.key !== null)
        || (event.storageArea !== null && event.storageArea !== window.localStorage)) return
      const syncGeneration = ++generation.current
      clearRefreshToken()
      setSessionExpired(false)
      const currentToken = getToken()
      if (!currentToken) {
        dropCache()
        setState({ ...SIGNED_OUT, explicitSignOut: true })
        navigate('/login', { replace: true })
        return
      }
      restoreStarted.current = true
      setState(LOADING)
      void dropCache().then(() => {
        if (generation.current !== syncGeneration || getToken() !== currentToken) return
        void restore()
      })
    }
    window.addEventListener('storage', syncOtherTabSession)
    return () => window.removeEventListener('storage', syncOtherTabSession)
  }, [dropCache, navigate, restore])

  const signIn = useCallback(
    async (email: string, password: string, signal?: AbortSignal) => {
      // no-cache: the Apollo cache would otherwise keep the password inside the mutation field key.
      const { data } = await client.mutate({
        mutation: LoginMutation,
        variables: { input: { email, password } },
        context: signal ? { fetchOptions: { signal } } : undefined,
        fetchPolicy: 'no-cache',
      })
      // A response racing an aborted request must never create a client session.
      if (signal?.aborted) throw new Error('Login request was aborted')
      if (!data) throw new Error('Empty login response')
      const { token, expiresIn, refreshToken, user, access, menu } = data.login
      generation.current++
      saveSessionToken(token, expiresIn, refreshToken)
      setState({ status: 'signedIn', user, access, menu, unreachable: false, explicitSignOut: false })
    },
    [client],
  )

  const adoptSession = useCallback(
    async ({ token, expiresIn, refreshToken, user, access, menu }: SessionPayload) => {
      // The API revoked the account's earlier sessions: the new tokens replace the stored ones, and data cached for
      // a previous identity must not outlive the switch.
      generation.current++
      saveSessionToken(token, expiresIn, refreshToken)
      await dropCache()
      setSessionExpired(false)
      setState({ status: 'signedIn', user, access, menu, unreachable: false, explicitSignOut: false })
    },
    [dropCache],
  )

  const signOut = useCallback(async () => {
    const token = getToken()
    generation.current++
    clearToken()
    dropCache()
    setSessionExpired(false)
    setState({ ...SIGNED_OUT, explicitSignOut: true })
    navigate('/login', { replace: true })
    try {
      if (token) {
        await client.mutate({
          mutation: LogoutMutation,
          context: { headers: { authorization: `Bearer ${token}` } },
          fetchPolicy: 'no-cache',
        })
      }
    } catch {
      // Network failure or an already dead session: the local sign-out must happen anyway.
    }
  }, [client, dropCache, navigate])

  const clearSessionExpired = useCallback(() => setSessionExpired(false), [])

  const updateUserProfile = useCallback((profile: Pick<AuthUser, 'id' | 'name' | 'email' | 'role'>) => {
    setState(current => current.status === 'signedIn' && current.user?.id === profile.id
      ? { ...current, user: { ...current.user, ...profile } }
      : current)
  }, [])

  const retry = useCallback(() => {
    setState(LOADING)
    void restore()
  }, [restore])

  const value = useMemo<AuthContextValue>(
    () => ({ ...state, sessionExpired, clearSessionExpired, signIn, adoptSession, signOut, retry, updateUserProfile }),
    [state, sessionExpired, clearSessionExpired, signIn, adoptSession, signOut, retry, updateUserProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
