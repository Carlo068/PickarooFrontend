import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

const SHOW_AFTER_MS = 100

function Block({ className }: { className: string }) {
  return <div className={`rounded-lg bg-canvas-soft motion-safe:animate-pulse ${className}`} />
}

function Card({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 rounded-2xl border border-canvas-soft bg-canvas p-4 md:p-6">{children}</div>
}

/** First load of the cart: the shape of the two-column page. A quick answer never shows it. */
export function CartSkeleton() {
  const { t } = useTranslation()
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setShown(true), SHOW_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [])
  return (
    <div className="min-h-96" aria-busy="true">
      <p role="status" className="sr-only">{shown && t('cart.loading')}</p>
      {shown && <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8" aria-hidden="true" data-testid="cart-skeleton">
        <div className="grid min-w-0 gap-4">
          <Card>
            <Block className="h-6 w-40" />
            {[1, 2].map(line => <div key={line} className="flex items-center gap-4">
              <Block className="size-16 shrink-0" />
              <Block className="h-6 min-w-0 flex-1" />
              <Block className="h-12 w-32 shrink-0" />
            </div>)}
          </Card>
          <Card>
            <Block className="h-6 w-56" />
            <div className="grid gap-3 sm:grid-cols-2"><Block className="h-14" /><Block className="h-14" /></div>
          </Card>
        </div>
        <Card>
          <Block className="h-6 w-40" />
          <Block className="h-6" />
          <Block className="h-6" />
          <Block className="h-14" />
        </Card>
      </div>}
    </div>
  )
}
