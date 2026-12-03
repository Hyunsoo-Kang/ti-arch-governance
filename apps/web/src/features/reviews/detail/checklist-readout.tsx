import type { Schemas } from '@tig/api-client'
import { Check, Link2, Minus, X } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { cn } from '@/shared/lib/cn'
import { AnswerSummaryBar } from '../checklist-answers'
import { groundHref } from './ground-href'

type Version = Schemas['ReviewVersionDto']

const ANSWER = {
  met: { icon: Check, tone: 'bg-st-accepted text-white' },
  unmet: { icon: X, tone: 'bg-st-rejected text-white' },
  na: { icon: Minus, tone: 'bg-muted text-white' },
} as const

export async function ChecklistReadout({ version }: { version: Version }) {
  const t = await getTranslations('reviews.detail')
  const ta = await getTranslations('reviews.answer')
  const byNo = new Map(version.body.answers.map((a) => [a.itemNo, a]))
  return (
    <section aria-labelledby="answers-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="answers-title" className="text-base font-black text-brand">
          {t('checklist')}
        </h2>
        <div className="w-full max-w-xs">
          <AnswerSummaryBar summary={version.answerSummary} />
        </div>
      </div>
      <ol className="flex flex-col divide-y rounded-2xl border bg-surface">
        {version.checklist.items.map((item) => {
          const a = byNo.get(item.no)
          const meta = a?.answer ? ANSWER[a.answer] : null
          const Icon = meta?.icon
          return (
            <li key={item.no} id={`item-${item.no}`} className="flex gap-3 p-4">
              <span
                className={cn(
                  'grid size-7 shrink-0 place-items-center rounded-full text-xs font-black',
                  meta ? meta.tone : 'bg-surface-2 text-muted ring-1 ring-inset ring-muted/30',
                )}
                title={a?.answer ? ta(a.answer) : ta('none')}
              >
                {Icon ? <Icon aria-hidden className="size-4" strokeWidth={3} /> : item.no}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">
                  <span className="mr-1.5 text-muted tabular-nums">#{item.no}</span>
                  {item.question}
                  {item.required ? <span className="ml-1 text-danger">*</span> : null}
                  {item.groundChanged ? (
                    <span className="ml-2 rounded-full bg-st-needs/14 px-2 py-0.5 text-[11px] font-bold text-st-needs">
                      {t('groundChanged')}
                    </span>
                  ) : null}
                </p>
                <p className="mt-0.5 text-xs font-bold text-muted">{a?.answer ? ta(a.answer) : ta('none')}</p>
                {a?.note ? <p className="mt-1.5 text-sm whitespace-pre-wrap">{a.note}</p> : null}
                {(a?.evidence.length ?? 0) > 0 || item.grounds.length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                    {a?.evidence.map((l) => (
                      <a
                        key={l.url}
                        href={l.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-link hover:underline"
                      >
                        <Link2 aria-hidden className="size-3" />
                        {l.name || l.url}
                      </a>
                    ))}
                    {item.grounds.map((g) => (
                      <Link
                        key={g.label}
                        href={groundHref(g)}
                        className="font-mono text-muted hover:text-primary"
                      >
                        {g.label}
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
