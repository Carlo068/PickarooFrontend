import type { ReactNode } from 'react'

/** Nothing to show yet: what is missing, one sentence and what to do about it. `level` follows the headings of the page. */
export function EmptyState({ level: Heading = 'h3', title, text, children }: { level?: 'h2' | 'h3'; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-3 rounded-2xl border border-canvas-soft bg-canvas-softer px-6 py-10 text-center">
      <Heading className="text-title-small font-bold">{title}</Heading>
      <p className="max-w-md text-body">{text}</p>
      {children}
    </div>
  )
}
