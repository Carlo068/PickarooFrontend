import { useTranslation } from 'react-i18next'
import type { StoreApplicationStatus } from '../../../gql/graphql'

const TONES: Record<StoreApplicationStatus, string> = {
  DRAFT: 'bg-neutral-100 text-neutral-800',
  SUBMITTED: 'bg-amber-100 text-amber-900',
  IN_REVIEW: 'bg-neutral-100 text-neutral-900',
  CHANGES_REQUESTED: 'bg-orange-100 text-orange-900',
  APPROVED: 'bg-emerald-100 text-emerald-900',
  REJECTED: 'bg-red-100 text-red-900',
}

function StatusBadge({ status }: { status: StoreApplicationStatus }) {
  const { t } = useTranslation()
  return <span className={`inline-block rounded-full px-3 py-1 text-xs font-medium ${TONES[status]}`}>{t(`storeApplication.statuses.${status}`)}</span>
}

export default StatusBadge
