import { ShieldAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { WordReveal } from '@/shared/ui/motion/word-reveal'

export function AdminHeading({ title, lead, action }: { title: string; lead?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 border-b pb-6 md:flex-row md:items-end md:justify-between">
      <div>
        <p className="text-xs font-bold tracking-[0.3em] text-primary">ADMIN</p>
        <h1 className="mt-2 text-3xl font-black text-brand">
          <WordReveal text={title} />
        </h1>
        {lead ? <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{lead}</p> : null}
      </div>
      {action}
    </div>
  )
}

export function AdminForbidden({ message }: { message: string }) {
  return (
    <main className="mx-auto max-w-6xl px-6 py-16">
      <div
        role="alert"
        className="flex items-center gap-3 rounded-2xl border bg-surface p-6 text-sm text-muted shadow-card"
      >
        <ShieldAlert aria-hidden className="size-5 text-danger" />
        {message}
      </div>
    </main>
  )
}
