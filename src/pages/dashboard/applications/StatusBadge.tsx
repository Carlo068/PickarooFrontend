import { useTranslation } from 'react-i18next'
import type { StoreApplicationStatus } from '../../../gql/graphql'

const TONES: Record<StoreApplicationStatus, string> = {
  DRAFT: 'bg-gray-100 text-gray-800',
  SUBMITTED: 'bg-amber-100 text-amber-900',
  IN_REVIEW: 'bg-sky-100 text-sky-900',
  CHANGES_REQUESTED: 'bg-orange-100 text-orange-900',
  APPROVED: 'bg-emerald-100 text-emerald-900',
  REJECTED: 'bg-red-100 text-red-900',
}

function StatusBadge({ status }: { status: StoreApplicationStatus }) {
  const { t } = useTranslation()
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[status]}`}>{t(`storeApplication.statuses.${status}`)}</span>
}

export default StatusBadge
