import { useMutation, useQuery } from '@apollo/client/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EmptyState } from '../../../components/EmptyState'
import { ErrorNotice } from '../../../components/ErrorNotice'
import { RowsSkeleton } from '../../../components/Skeleton'
import { useAuth } from '../../../auth/useAuth'
import { formatDateTime } from '../../../format'
import { hasErrorCode } from '../../../graphql/errors'
import { ReissueStoreInvitationMutation, StoreInvitationsQuery } from '../../../invitation/operations'

/**
 * Pending invitations of the selected branch with a "Reenviar" action. Only an OWNER and an ADMIN may list them, so the
 * query is not even sent for other roles; a FORBIDDEN answer (an OWNER of another branch) hides the section too.
 * The caller keys it by branch, so a branch change starts without the previous notices.
 */
export default function StoreInvitationsSection({ storeId }: { storeId: string }) {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const canList = user?.role === 'OWNER' || user?.role === 'ADMIN'
  const [notice, setNotice] = useState('')
  const [error, setError] = useState<{ reason: unknown } | null>(null)
  const [resendingId, setResendingId] = useState<string | null>(null)
  const invitations = useQuery(StoreInvitationsQuery, { variables: { storeId }, skip: !canList, fetchPolicy: 'cache-and-network' })
  const [reissue] = useMutation(ReissueStoreInvitationMutation)
  const pending = (invitations.data?.storeInvitations ?? []).filter(invitation => invitation.status === 'PENDING')

  if (!canList || (invitations.error && hasErrorCode(invitations.error, 'FORBIDDEN'))) return null

  async function resend(id: string, email: string) {
    setError(null); setNotice(''); setResendingId(id)
    try {
      await reissue({ variables: { id } })
    } catch (reason) {
      setError({ reason })
      setResendingId(null)
      return
    }
    // The resend succeeded: a failed list refresh is told as part of that same notice, never as an error.
    const refreshed = await invitations.refetch().then(() => true, () => false)
    setNotice(t(refreshed ? 'storeInvitations.resent' : 'storeInvitations.resentStale', { email }))
    setResendingId(null)
  }

  return (
    <section className="rounded-2xl border border-line bg-canvas p-4 sm:p-6" aria-labelledby="store-invitations-heading">
      <h2 id="store-invitations-heading" className="text-title-small font-bold">{t('storeInvitations.title')}</h2>
      <p className="mt-1 text-sm text-body">{t('storeInvitations.description')}</p>
      {error && <ErrorNotice className="mt-3" error={error.reason} operation="ReissueStoreInvitation" />}
      {notice && <p className="notice notice-positive mt-3" role="status">{notice}</p>}
      {invitations.loading && !invitations.data ? <RowsSkeleton className="mt-4" label={t('storeInvitations.loading')} heading={false} rows={2} />
        : invitations.error && !invitations.data ? <ErrorNotice className="mt-4" error={invitations.error} operation="StoreInvitations" onRetry={() => void invitations.refetch()} />
        : pending.length === 0 ? <div className="mt-4"><EmptyState title={t('storeInvitations.empty')} text={t('storeInvitations.emptyText')} /></div>
        : <ul className="mt-4 divide-y divide-line rounded-2xl border border-line" aria-label={t('storeInvitations.title')}>
          {pending.map(invitation => <li key={invitation.id} className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <h3 className="font-bold break-words">{invitation.email}</h3>
              <p className="text-sm text-body">
                {t(`invitation.roles.${invitation.role}`)} · {t(invitation.expired ? 'storeInvitations.expired' : 'storeInvitations.expires', { date: formatDateTime(invitation.expiresAt, i18n.language) })}
              </p>
              {invitation.emailStatus === 'FAILED' && <span className="badge badge-warning mt-1">{t('storeInvitations.emailFailed')}</span>}
            </div>
            <button className="btn-secondary" type="button" disabled={resendingId !== null} onClick={() => void resend(invitation.id, invitation.email)}>
              {t(resendingId === invitation.id ? 'storeInvitations.resending' : 'storeInvitations.resend')}
            </button>
          </li>)}
        </ul>}
    </section>
  )
}
