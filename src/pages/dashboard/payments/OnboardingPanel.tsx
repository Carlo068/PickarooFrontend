import { loadConnectAndInitialize } from '@stripe/connect-js/pure'
import { ConnectAccountOnboarding, ConnectComponentsProvider, ConnectNotificationBanner } from '@stripe/react-connect-js'
import { useApolloClient } from '@apollo/client/react'
import { useState } from 'react'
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
  const [connect] = useState(() => {
    let first: string | null = session.clientSecret
    return loadConnectAndInitialize({
      publishableKey: session.publishableKey,
      locale,
      appearance: { variables: { colorPrimary: '#d94310' } },
      fetchClientSecret: async () => {
        if (first) {
          const secret = first
          first = null
          return secret
        }
        const { data } = await client.mutate({ mutation: CreateStorePaymentOnboardingSession, variables: { storeId }, fetchPolicy: 'no-cache' })
        if (!data) throw new Error('No onboarding session')
        return data.createStorePaymentOnboardingSession.clientSecret
      },
    })
  })
  return (
    <ConnectComponentsProvider connectInstance={connect}>
      <ConnectNotificationBanner onLoadError={onLoadError} />
      <ConnectAccountOnboarding onExit={onExit} onLoadError={onLoadError} />
    </ConnectComponentsProvider>
  )
}

export default OnboardingPanel
