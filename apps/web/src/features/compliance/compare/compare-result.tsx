import type { Schemas } from '@tig/api-client'
import { ArrowRight } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { cn } from '@/shared/lib/cn'
import { type JudgmentValue } from '../detail/detail-badges'
import { RateChange } from './rate-change'

const JUDGMENTS: readonly JudgmentValue[] = ['compliant', 'noncompliant', 'exception', 'na']
const isJudgment = (value: string | null): value is JudgmentValue =>
  value !== null && (JUDGMENTS as readonly string[]).includes(value)

export async function CompareResult({ diff }: { diff: Schemas['AssessmentCompareDto'] }) {
  const t = await getTranslations('compliance.views.compare')
  const judgment = (value: string | null) => (isJudgment(value) ? t(`judgment.${value}`) : t('judgment.none'))
  const changed = diff.items.filter((i) => i.change !== 'same')
  const techChanges = diff.technologies.added.length + diff.technologies.removed.length
  return (
    <div className="flex flex-col gap-6">
      <RateChange from={diff.from} to={diff.to} />
      {changed.length === 0 && techChanges === 0 ? (
        <p className="text-sm text-muted">{t('noChange')}</p>
      ) : null}
      {changed.length > 0 ? (
        <section aria-labelledby="cmp-compare-items">
          <h2 id="cmp-compare-items" className="text-xs font-bold tracking-wide text-muted">
            {t('items', { count: changed.length })}
          </h2>
          <ol className="mt-1.5 flex flex-col divide-y rounded-xl border bg-surface">
            {changed.map((c) => (
              <li key={c.key} className="flex flex-col gap-1.5 p-3.5 text-sm">
                <p className="font-bold">
                  <span className="mr-1.5 font-mono text-muted">{c.key}</span>
                  {c.question}
                  {c.change === 'added' || c.change === 'removed' ? (
                    <span
                      className={cn(
                        'ml-2 rounded-full px-2 py-0.5 text-[11px] font-black',
                        c.change === 'added'
                          ? 'bg-st-accepted/12 text-st-accepted'
                          : 'bg-st-rejected/10 text-st-rejected',
                      )}
                    >
                      {t(`change.${c.change}`)}
                    </span>
                  ) : null}
                </p>
                <p className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className="rounded-full bg-surface-2 px-2 py-0.5 text-muted">
                    {judgment(c.before)}
                  </span>
                  <ArrowRight aria-label={t('to')} className="size-3.5 text-muted" />
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5',
                      c.after === 'noncompliant'
                        ? 'bg-st-rejected/10 text-st-rejected'
                        : c.after === 'compliant'
                          ? 'bg-st-accepted/12 text-st-accepted'
                          : 'bg-primary/10 text-primary',
                    )}
                  >
                    {judgment(c.after)}
                  </span>
                </p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
      {techChanges > 0 ? (
        <section aria-labelledby="cmp-compare-tech">
          <h2 id="cmp-compare-tech" className="text-xs font-bold tracking-wide text-muted">
            {t('technologies')}
          </h2>
          <ul className="mt-1.5 flex flex-wrap gap-1.5 rounded-xl border bg-surface p-3.5 text-xs font-bold">
            {diff.technologies.added.map((x) => (
              <li key={`+${x}`} className="rounded-full bg-st-accepted/12 px-2.5 py-1 text-st-accepted">
                <span className="sr-only">{t('change.added')} </span>+ {x}
              </li>
            ))}
            {diff.technologies.removed.map((x) => (
              <li
                key={`-${x}`}
                className="rounded-full bg-st-rejected/10 px-2.5 py-1 text-st-rejected line-through"
              >
                <span className="sr-only">{t('change.removed')} </span>− {x}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
