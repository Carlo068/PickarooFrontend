import { useTranslation } from 'react-i18next'
import type { StoreApplicationStatus } from '../../../gql/graphql'

const TONES: Record<StoreApplicationStatus, string> = {
  DRAFT: 'badge-neutral',
  SUBMITTED: 'badge-warning',
  IN_REVIEW: 'badge-ink',
  CHANGES_REQUESTED: 'badge-warning',
  APPROVED: 'badge-positive',
  REJECTED: 'badge-negative',
}

function StatusBadge({ status }: { status: StoreApplicationStatus }) {
  const { t } = useTranslation()
  return <span className={`badge ${TONES[status]}`}>{t(`storeApplication.statuses.${status}`)}</span>
}

export default StatusBadge
