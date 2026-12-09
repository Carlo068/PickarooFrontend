import { useMutation, useQuery } from '@apollo/client/react'
import { lazy, Suspense, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../../../auth/useAuth'
import { useCurrentStore } from '../../../dashboard/useCurrentStore'
import { formatDateTime } from '../../../format'
import type { StorePaymentAccountQuery as AccountResult } from '../../../gql/graphql'
import { errorMessage } from '../../../graphql/errors'
import { useDocumentTitle } from '../../../i18n/useDocumentTitle'
import {
  CreateStorePaymentDashboardLink, CreateStorePaymentOnboardingSession, RefreshStorePaymentAccount, StorePaymentAccountQuery,
} from '../../../payments/operations'
import { externalUrl, redirectToExternal } from '../../../payments/redirect'
import type { OnboardingSession } from './OnboardingPanel'

const OnboardingPanel = lazy(() => import('./OnboardingPanel'))

type Account = AccountResult['storePaymentAccount']

const CAPABILITY_COLORS: Record<string, string> = {
  ACTIVE: 'bg-emerald-100 text-emerald-900',
  PENDING: 'bg-amber-100 text-amber-900',
  RESTRICTED: 'bg-red-100 text-red-900',
  REJECTED: 'bg-red-100 text-red-900',
  UNSUPPORTED: 'bg-neutral-100 text-neutral-900',
  NONE: 'bg-neutral-100 text-neutral-900',
}

function CapabilityBadge({ status }: { status: string | null | undefined }) {
  const { t } = useTranslation()
  const key = status ?? 'NONE'
  return <span className={`inline-block rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap ${CAPABILITY_COLORS[key]}`}>{t(`payments.capability.${key}`)}</span>
}

/**
 * The branch's Stripe payments account: its status, the embedded onboarding (OWNER only), the Express dashboard link
 * (OWNER only) and a status refresh. An ADMIN can read the status and refresh it, but the API gives the onboarding and the
 * dashboard link to the branch's OWNER alone. Everything here uses `no-cache`: nothing of the account is kept in the cache.
 */
function PaymentsPage() {
  const { t, i18n } = useTranslation()
  const { access } = useAuth()
  const { stores, scope, loading: storesLoading } = useCurrentStore()
  const storeId = scope.kind === 'store' ? scope.id : null
  // The API checks the OWNER role of the branch, not a permission, so this is the one place that reads the role.
  const isOwner = access?.role === 'OWNER'
  useDocumentTitle('menu.pagos')

  const query = useQuery(StorePaymentAccountQuery, { variables: { storeId: storeId ?? '' }, skip: !storeId, fetchPolicy: 'no-cache', notifyOnNetworkStatusChange: true })
  const [startOnboarding, startState] = useMutation(CreateStorePaymentOnboardingSession, { fetchPolicy: 'no-cache' })
  const [openDashboard, dashboardState] = useMutation(CreateStorePaymentDashboardLink, { fetchPolicy: 'no-cache' })
  const [refreshAccount, refreshState] = useMutation(RefreshStorePaymentAccount, { fetchPolicy: 'no-cache' })
  // The failed action's error, kept as the error so its text follows a language switch.
  const [actionError, setActionError] = useState<{ error: unknown } | null>(null)
  const [refreshed, setRefreshed] = useState<Account | null>(null)
  const [session, setSession] = useState<(OnboardingSession & { storeId: string }) | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [notice, setNotice] = useState(false)

  const account = refreshed && refreshed.storeId === storeId ? refreshed : query.data?.storePaymentAccount
  const activeSession = session && session.storeId === storeId ? session : null
  const busy = startState.loading || dashboardState.loading || refreshState.loading

  async function refresh() {
    if (!storeId) return
    setActionError(null)
    try {
      const result = await refreshAccount({ variables: { storeId } })
      if (result.data) setRefreshed(result.data.refreshStorePaymentAccount)
      return true
    } catch (failure) {
      setActionError({ error: failure })
      return false
    }
  }

  async function start() {
    if (!storeId) return
    setActionError(null)
    setNotice(false)
    setLoadFailed(false)
    try {
      const result = await startOnboarding({ variables: { storeId } })
      const created = result.data?.createStorePaymentOnboardingSession
      if (created) setSession({ storeId, clientSecret: created.clientSecret, publishableKey: created.publishableKey })
    } catch (failure) {
      setActionError({ error: failure })
    }
  }

  async function dashboard() {
    if (!storeId) return
    setActionError(null)
    try {
      const result = await openDashboard({ variables: { storeId } })
      const url = externalUrl(result.data?.createStorePaymentDashboardLink.url)
      if (url) redirectToExternal(url)
    } catch (failure) {
      setActionError({ error: failure })
    }
  }

  async function finishOnboarding() {
    setSession(null)
    setNotice(true)
    await refresh()
  }

  const needsSetup = !account?.connected || account.requirementsDue || account.transfersStatus !== 'ACTIVE'

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold">{t('payments.title')}</h1>
        <p className="mt-2 max-w-3xl text-sm text-(--pickaroo-muted)">{t('payments.description')}</p>
      </header>

      {actionError && <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900" role="alert">{errorMessage(actionError.error)}</p>}
      {notice && !actionError && <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900" role="status">{t('payments.onboardingDone')}</p>}

      {storesLoading ? (
        <p className="state-box" role="status">{t('payments.loadingStores')}</p>
      ) : !storeId ? (
        <section className="state-box" aria-labelledby="payments-select-store">
          <h2 id="payments-select-store" className="font-semibold">{stores.length === 0 ? t('payments.noStoresTitle') : t('payments.selectStoreTitle')}</h2>
          <p className="mt-1">{stores.length === 0 ? t('payments.noStoresText') : t('payments.selectStoreText')}</p>
        </section>
      ) : query.loading && !account ? (
        <p className="state-box" role="status">{t('payments.loading')}</p>
      ) : query.error && !account ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900" role="alert">
          <p>{errorMessage(query.error)}</p>
          <button className="mt-2 font-medium underline" type="button" onClick={() => void query.refetch().catch(() => undefined)}>{t('payments.retry')}</button>
        </div>
      ) : account && (
        <>
          <section className="rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-5 shadow-sm" aria-labelledby="payments-status-title">
            <h2 id="payments-status-title" className="text-lg font-semibold">{t('payments.statusTitle')}</h2>
            {!account.connected && <p className="mt-2 text-sm text-(--pickaroo-muted)">{t('payments.notConnected')}</p>}
            <dl className="mt-4 grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 text-sm">
              <dt>{t('payments.cardPayments')}</dt>
              <dd className="text-right"><span className={`inline-block rounded-full px-3 py-1 text-xs font-medium ${account.cardPaymentsEnabled ? 'bg-emerald-100 text-emerald-900' : 'bg-neutral-100 text-neutral-900'}`}>{t(account.cardPaymentsEnabled ? 'payments.cardPaymentsOn' : 'payments.cardPaymentsOff')}</span></dd>
              <dt>{t('payments.transfers')}</dt>
              <dd className="text-right"><CapabilityBadge status={account.transfersStatus} /></dd>
              <dt>{t('payments.payouts')}</dt>
              <dd className="text-right"><CapabilityBadge status={account.payoutsStatus} /></dd>
            </dl>
            {account.requirementsDue && <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950" role="status">{t('payments.requirementsDue')}</p>}
            <p className="mt-4 text-xs text-(--pickaroo-muted)">{account.syncedAt ? t('payments.syncedAt', { time: formatDateTime(account.syncedAt, i18n.language) }) : t('payments.neverSynced')}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {isOwner && needsSetup && !activeSession && (
                <button className="btn-primary" type="button" disabled={busy} onClick={() => void start()}>
                  {startState.loading ? t('payments.starting') : t(account.connected ? 'payments.continue' : 'payments.start')}
                </button>
              )}
              {isOwner && account.connected && (
                <button className="btn-secondary" type="button" disabled={busy} onClick={() => void dashboard()}>
                  {dashboardState.loading ? t('payments.opening') : t('payments.openDashboard')}
                </button>
              )}
              <button className="btn-secondary" type="button" disabled={busy} onClick={() => void refresh()}>
                {refreshState.loading ? t('payments.refreshing') : t('payments.refresh')}
              </button>
            </div>
            {!isOwner && <p className="mt-4 text-sm text-(--pickaroo-muted)">{t('payments.readOnly')}</p>}
          </section>

          {isOwner && activeSession && (
            <section className="rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-5 shadow-sm" aria-labelledby="payments-onboarding-title">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="payments-onboarding-title" className="text-lg font-semibold">{t('payments.onboardingTitle')}</h2>
                <button className="btn-secondary" type="button" onClick={() => void finishOnboarding()}>{t('payments.onboardingClose')}</button>
              </div>
              {loadFailed && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900" role="alert">{t('payments.onboardingError')}</p>}
              <div className="mt-4">
                <Suspense fallback={<p className="text-sm text-(--pickaroo-muted)" role="status">{t('payments.onboardingLoading')}</p>}>
                  <OnboardingPanel
                    storeId={activeSession.storeId}
                    session={activeSession}
                    locale={i18n.language.startsWith('es') ? 'es-MX' : 'en-US'}
                    onExit={() => void finishOnboarding()}
                    onLoadError={() => setLoadFailed(true)}
                  />
                </Suspense>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}

export default PaymentsPage
