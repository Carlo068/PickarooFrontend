import type { ReactNode } from 'react'
import { Link } from 'react-router'
import LanguageSwitch from '../../components/LanguageSwitch'

/**
 * Frame of the public store application pages: white top bar (logo, language), a petrol title band and the content
 * card. `aside` (the step list) sits in its own sticky column from desktop width.
 */
export default function StoreApplicationShell({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return <div className="flex min-h-screen flex-col bg-canvas-softer text-text">
    <header className="border-b border-canvas-soft bg-canvas">
      <div className="page-container flex h-16 items-center justify-between gap-3">
        <Link className="inline-flex min-h-11 items-center" to="/" aria-label="Pickaroo">
          <img src="/pickaroo-wordmark.png" alt="" width="144" height="36" className="h-8 w-32 object-contain object-left" />
        </Link>
        <LanguageSwitch />
      </div>
    </header>
    <main className="flex-1">
      <div className="bg-band text-white">
        <div className="page-container py-8 md:py-12">
          <h1 className="text-title-card font-bold md:text-display-section">{title}</h1>
        </div>
      </div>
      <div className="page-container py-6 md:py-10">
        <div className={aside ? 'grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8' : 'mx-auto max-w-3xl'}>
          {aside && <div className="min-w-0 lg:sticky lg:top-6">{aside}</div>}
          <div className="flex min-w-0 flex-col gap-4 rounded-2xl border border-canvas-soft bg-canvas p-4 md:p-8">{children}</div>
        </div>
      </div>
    </main>
  </div>
}
