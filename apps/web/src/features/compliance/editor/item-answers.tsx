import type { ReactNode } from 'react'
import { AnswerProgress } from './answer-progress'

export function ItemAnswers({
  id,
  title,
  lead,
  progress,
  children,
}: {
  id: string
  title: string
  lead?: string
  progress?: { done: number; total: number; label: string } | undefined
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h2 id={id} className="text-xl font-black tracking-tight text-brand">
            {title}
          </h2>
          {lead ? <p className="mt-1 text-xs text-muted">{lead}</p> : null}
        </div>
        {progress ? (
          <div className="w-full max-w-sm">
            <AnswerProgress {...progress} />
          </div>
        ) : null}
      </div>
      <ol className="flex flex-col divide-y overflow-hidden rounded-2xl border bg-background">{children}</ol>
    </section>
  )
}
