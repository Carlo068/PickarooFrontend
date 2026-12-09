import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

const SHOW_AFTER_MS = 100

export function SkeletonBlock({ className }: { className: string }) {
  return <div className={`rounded-lg bg-canvas-soft motion-safe:animate-pulse ${className}`} />
}

export function SkeletonCard({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 rounded-2xl border border-canvas-soft bg-canvas p-4 md:p-6">{children}</div>
}

/** Placeholder of content that is loading, with the shape it will have. A quick answer never shows it; `label` is what a screen reader hears. */
export function Skeleton({ label, className, testId, children }: { label: string; className?: string; testId?: string; children: ReactNode }) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setShown(true), SHOW_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [])
  return (
    <div className={className} aria-busy="true">
      <p role="status" className="sr-only">{shown && label}</p>
      {shown && <div aria-hidden="true" data-testid={testId}>{children}</div>}
    </div>
  )
}

/** A page (with its heading) or only a list that is loading. */
export function RowsSkeleton({ label, heading = true, rows = 3, className }: { label: string; heading?: boolean; rows?: number; className?: string }) {
  return (
    <Skeleton label={label} className={className}>
      {heading && <SkeletonBlock className="mb-6 h-8 w-56 max-w-full" />}
      <div className="grid gap-4">
        {Array.from({ length: rows }, (_, row) => <SkeletonCard key={row}><SkeletonBlock className="h-5 w-1/2" /><SkeletonBlock className="h-5 w-1/3" /></SkeletonCard>)}
      </div>
    </Skeleton>
  )
}

/** A title, two fields and a button: the sign-in column. */
export function FormSkeleton({ label }: { label: string }) {
  return (
    <Skeleton label={label} className="w-full max-w-sm">
      <SkeletonBlock className="h-10 w-56 max-w-full" />
      <div className="mt-8 grid gap-6">
        {[1, 2].map(field => <div key={field} className="grid gap-2"><SkeletonBlock className="h-5 w-32" /><SkeletonBlock className="h-12" /></div>)}
        <SkeletonBlock className="h-14" />
      </div>
    </Skeleton>
  )
}
