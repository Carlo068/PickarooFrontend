import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { StoreIcon } from './StoreIcon'
import type { StoreIconName } from './StoreIcon'

const POINTS: { key: string; icon: StoreIconName }[] = [
  { key: 'delivery', icon: 'truck' },
  { key: 'fresh', icon: 'map-pin' },
  { key: 'orders', icon: 'package' },
]

/**
 * Frame of the sign-in, sign-up, recovery and invitation pages: a white top bar with the logo, then the form centred
 * in its column and, from desktop width, a petrol band beside it so the page uses the whole screen.
 */
function AuthShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-text">
      <header className="border-b border-canvas-soft">
        <div className="page-container flex h-16 items-center">
          <Link className="inline-flex min-h-11 items-center" to="/" aria-label="Pickaroo">
            <img src="/pickaroo-wordmark.png" alt="" width="144" height="36" className="h-8 w-32 object-contain object-left" />
          </Link>
        </div>
      </header>
      <div className="grid flex-1 lg:grid-cols-2">
        <main className="flex justify-center px-4 py-10 md:py-16 lg:items-center">
          {children}
        </main>
        <aside className="hidden bg-band text-white lg:flex lg:items-center">
          <div className="max-w-lg px-16 py-16">
            <h2 className="text-display-section font-bold">{t('authShell.title')}</h2>
            <ul className="mt-10 flex flex-col gap-6">
              {POINTS.map(point => (
                <li key={point.key} className="flex items-center gap-4 text-lead font-medium">
                  <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-white/15"><StoreIcon name={point.icon} size={22} /></span>
                  {t(`authShell.points.${point.key}`)}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  )
}

export default AuthShell
