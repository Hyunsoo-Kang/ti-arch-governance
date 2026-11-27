'use client'

import type { Schemas } from '@tig/api-client'
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { Skeleton } from '@/shared/ui/skeleton'

type Readiness = Schemas['ReadinessDto']

/** 사전 검사(005 FR-014·FR-015): 막는 문제·참고 경고·기준선과 어긋나는 기술 */
export function ReadinessPanel({
  readiness,
  pending,
  technologyName,
}: {
  readiness: Readiness | undefined
  pending: boolean
  technologyName: (id: string) => string
}) {
  const t = useTranslations('reviews.editor')
  const tl = useTranslations('reviews.editor.level')
  const jump = (itemNos?: number[]) =>
    itemNos && itemNos.length > 0 ? (
      <span className="ml-1 inline-flex flex-wrap gap-1">
        {itemNos.map((no) => (
          <a
            key={no}
            href={`#item-${no}`}
            className="rounded-full bg-surface-2 px-1.5 font-mono text-[11px] font-bold text-foreground hover:bg-primary/10"
          >
            #{no}
          </a>
        ))}
      </span>
    ) : null

  return (
    <section
      aria-labelledby="review-readiness"
      aria-busy={pending}
      className="flex flex-col gap-3 rounded-2xl border bg-surface p-4"
    >
      <h2 id="review-readiness" className="text-sm font-black text-brand">
        {t('readiness')}
      </h2>
      {!readiness ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-3 w-[70%]" />
          <Skeleton className="h-3 w-[50%]" />
        </div>
      ) : (
        <div className={cn('flex flex-col gap-3 transition-opacity', pending && 'opacity-60')}>
          {readiness.problems.length === 0 ? (
            <p className="flex items-center gap-1.5 text-sm font-bold text-st-accepted">
              <CheckCircle2 aria-hidden className="size-4" />
              {t('ready')}
            </p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {readiness.problems.map((p) => (
                <li
                  key={p.code + (p.itemNos ?? []).join(',')}
                  className="flex items-start gap-1.5 text-sm text-danger"
                >
                  <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
                  <span>
                    {p.message}
                    {jump(p.itemNos)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {readiness.warnings.length > 0 ? (
            <ul className="flex flex-col gap-1.5">
              {readiness.warnings.map((w) => (
                <li key={w.code} className="flex items-start gap-1.5 text-xs text-muted">
                  <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                  <span>
                    <span className="font-bold">{t('warning')}</span> · {w.message}
                    {jump(w.itemNos)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {readiness.conflicts.length > 0 ? (
            <div className="flex flex-col gap-1.5 rounded-xl border border-st-rejected/30 bg-st-rejected/5 p-3">
              <p className="flex items-center gap-1.5 text-xs font-black text-st-rejected">
                <ShieldAlert aria-hidden className="size-3.5" />
                {t('conflicts')}
              </p>
              <p className="text-xs text-muted">{t('conflictsLead')}</p>
              <ul className="flex flex-col gap-1">
                {readiness.conflicts.map((c) => (
                  <li key={c.citation + c.technologyId} className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-foreground">{technologyName(c.technologyId)}</span>
                    <span className="rounded-full bg-st-rejected/12 px-2 py-0.5 font-bold text-st-rejected">
                      {tl(c.level)}
                    </span>
                    <span className="font-mono text-muted">{c.citation}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </section>
  )
}
