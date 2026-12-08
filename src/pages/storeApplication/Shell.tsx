import type { ReactNode } from 'react'
import LanguageSwitch from '../../components/LanguageSwitch'
import PickarooAuthBrand from '../../components/PickarooAuthBrand'

/** Frame of the public store application pages: brand, title and language switch. */
export default function StoreApplicationShell({ title, children }: { title: string; children: ReactNode }) {
  return <main className="min-h-screen bg-(--pickaroo-page) px-3 py-6 sm:px-6">
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 rounded-2xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4 shadow-sm sm:p-6">
      <PickarooAuthBrand />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <LanguageSwitch />
      </div>
      {children}
    </div>
  </main>
}
