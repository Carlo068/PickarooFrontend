import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'
import { hasAnyPermission, hasPermission } from './access'
import { useAuth } from './useAuth'

interface RequirePermissionProps {
  /** The permission that unlocks the screen. */
  permission: string
  /** Alternatives: holding any of these also unlocks it. */
  anyOf?: readonly string[]
  children: ReactNode
}

/** Renders its children only when `access.permissions` allows it. Never looks at role names. */
function RequirePermission({ permission, anyOf = [], children }: RequirePermissionProps) {
  const { t } = useTranslation()
  const { access } = useAuth()
  if (hasPermission(access, permission) || hasAnyPermission(access, anyOf)) return <>{children}</>
  return (
    <div className="state-box" role="alert">
      <h2 className="text-xl font-semibold text-(--pickaroo-onyx)">{t('auth.noPermissionTitle')}</h2>
      <p>{t('auth.noPermissionText')}</p>
    </div>
  )
}

export default RequirePermission
