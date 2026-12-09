import { loadConnectAndInitialize } from '@stripe/connect-js/pure'
import type { StripeConnectInstance } from '@stripe/connect-js/pure'
import { ConnectAccountOnboarding, ConnectComponentsProvider, ConnectNotificationBanner } from '@stripe/react-connect-js'
import { useApolloClient } from '@apollo/client/react'
import { useEffect, useRef, useState } from 'react'
import { CreateStorePaymentOnboardingSession } from '../../../payments/operations'

export interface OnboardingSession {
  clientSecret: string
  publishableKey: string
}

interface OnboardingPanelProps {
  storeId: string
  /** The session the click on "Set up payments" already created. */
  session: OnboardingSession
  /** Stripe locale, e.g. `es-MX`. */
  locale: string
  onExit: () => void
  onLoadError: () => void
}

/**
 * Stripe Connect embedded onboarding (and the notification banner Stripe requires next to it). Kept in its own file so the
 * Connect libraries load only when an owner starts the setup. Stripe asks for a new client secret when the session
 * expires; that creates a fresh onboarding session.
 */
function OnboardingPanel({ storeId, session, locale, onExit, onLoadError }: OnboardingPanelProps) {
  const client = useApolloClient()
  const [connect, setConnect] = useState<StripeConnectInstance | null>(null)
  // The session the click already created is handed out once; any later secret (an expired session, or a second instance
  // under StrictMode's double effect) is a new onboarding session.
  const firstSecret = useRef<string | null>(session.clientSecret)
  const { publishableKey } = session
  useEffect(() => {
    const instance = loadConnectAndInitialize({
      publishableKey,
      locale,
      appearance: { variables: { colorPrimary: '#d94310' } },
      fetchClientSecret: async () => {
        if (firstSecret.current) {
          const secret = firstSecret.current
          firstSecret.current = null
          return secret
        }
        const { data } = await client.mutate({ mutation: CreateStorePaymentOnboardingSession, variables: { storeId }, fetchPolicy: 'no-cache' })
        if (!data) throw new Error('No onboarding session')
        return data.createStorePaymentOnboardingSession.clientSecret
      },
    })
    setConnect(instance)
    return () => {
      setConnect(null)
      void instance.logout().catch(() => undefined)
    }
  }, [client, storeId, publishableKey, locale])
  if (!connect) return null
  return (
    <ConnectComponentsProvider connectInstance={connect}>
      <ConnectNotificationBanner onLoadError={onLoadError} />
      <ConnectAccountOnboarding onExit={onExit} onLoadError={onLoadError} />
    </ConnectComponentsProvider>
  )
}

export default OnboardingPanel
