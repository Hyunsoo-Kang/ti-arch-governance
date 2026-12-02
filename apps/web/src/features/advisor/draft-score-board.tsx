'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { CircleHelp, Gauge, TriangleAlert } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { prefersReducedMotion } from '@/shared/ui/motion/spring'

type Dimension = Schemas['DraftDimensionDto']

/** 판정 문턱(011 judge.ts NOUL_YES·NOUL_NO와 같은 값) */
const CONFLICT_YES = 0.7
const CONFLICT_NO = 0.3

const pct = (v: number) => Math.round(v * 100)

function toneOf(score: number): { bar: string; text: string; stroke: string } {
  if (score >= 0.75) return { bar: 'bg-st-accepted', text: 'text-st-accepted', stroke: 'var(--st-accepted)' }
  if (score >= 0.45) return { bar: 'bg-st-waiver', text: 'text-st-waiver', stroke: 'var(--st-waiver)' }
  return { bar: 'bg-danger', text: 'text-danger', stroke: 'var(--danger)' }
}

/**
 * ADR AI 점검의 항목별 기준표 점수(011 US3). 판정이 없었으면(꺼짐·실패·리뷰 초안) 아무것도 그리지 않는다.
 * 점수는 보조 신호: 신뢰도가 낮은 항목은 흐리게 "확인 필요"로 보인다.
 */
export function DraftScoreBoard({ requestId }: { requestId: string }) {
  const t = useTranslations('advisor.check.scores')
  const scores = useQuery({
    queryKey: ['advisor-request-scores', requestId],
    queryFn: () =>
      unwrap(api.GET('/api/v1/advisor/requests/{id}/scores', { params: { path: { id: requestId } } })),
  })
  const board = scores.data?.board
  if (!board) return null
  const conflict = board.conflict
  return (
    <section
      aria-labelledby="ai-check-scores"
      className="m-fade-up flex flex-col gap-4 rounded-xl bg-surface-2/60 p-4"
    >
      <div className="flex items-center gap-4">
        <OverallRing value={board.overall} label={t('overallLabel', { pct: pct(board.overall) })} />
        <div className="min-w-0">
          <h3 id="ai-check-scores" className="flex items-center gap-1.5 text-sm font-black text-foreground">
            <Gauge aria-hidden className="size-4 text-brand" />
            {t('title')}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-muted">{t('lead')}</p>
        </div>
      </div>
      {conflict !== null && conflict > CONFLICT_NO ? (
        <p
          className={cn(
            'flex items-start gap-1.5 rounded-lg px-3 py-2 text-xs font-bold',
            conflict >= CONFLICT_YES ? 'bg-danger/10 text-danger' : 'bg-st-waiver/12 text-st-waiver',
          )}
        >
          <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          {conflict >= CONFLICT_YES
            ? t('conflictHigh', { pct: pct(conflict) })
            : t('conflictUnsure', { pct: pct(conflict) })}
        </p>
      ) : null}
      <ul className="flex flex-col gap-3">
        {board.dimensions.map((d, i) => (
          <DimensionBar key={d.key} dimension={d} index={i} />
        ))}
      </ul>
    </section>
  )
}

function DimensionBar({ dimension: d, index }: { dimension: Dimension; index: number }) {
  const t = useTranslations('advisor.check.scores')
  const name = t(`dimension.${d.key as 'context'}`)
  const level = t(`level.${String(Math.min(3, d.level)) as '0'}`)
  const tone = toneOf(d.score)
  return (
    <li className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs">
        <span className="font-bold text-foreground">{name}</span>
        <span className="flex items-center gap-1.5">
          {d.uncertain ? (
            <span
              title={t('uncertainHint', { pct: pct(d.confidence) })}
              className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-[11px] font-bold text-muted"
            >
              <CircleHelp aria-hidden className="size-3" />
              {t('uncertain')}
            </span>
          ) : null}
          <span className={cn('font-black tabular-nums', d.uncertain ? 'text-muted' : tone.text)}>
            {level}
          </span>
        </span>
      </div>
      <div
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct(d.score)}
        aria-label={[
          t('barLabel', { name, level, pct: pct(d.score) }),
          d.uncertain ? t('uncertainHint', { pct: pct(d.confidence) }) : null,
        ]
          .filter(Boolean)
          .join(' ')}
        className="h-2 overflow-hidden rounded-full bg-border/70"
      >
        <span
          style={{ width: `${Math.max(4, pct(d.score))}%`, ['--d' as string]: `${index * 70}ms` }}
          className={cn('m-grow-x block h-full rounded-full', d.uncertain ? 'bg-muted/50' : tone.bar)}
        />
      </div>
      <p className={cn('text-[11px] leading-relaxed', d.uncertain ? 'text-muted' : 'text-foreground/80')}>
        {d.explanation}
        <span className="ml-1 text-muted tabular-nums">· {t('confidence', { pct: pct(d.confidence) })}</span>
      </p>
    </li>
  )
}

const R = 26
const C = 2 * Math.PI * R

/** 종합 점수 고리. 그림은 장식이고 같은 값을 글로 읽는다 */
function OverallRing({ value, label }: { value: number; label: string }) {
  const t = useTranslations('advisor.check.scores')
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (prefersReducedMotion()) {
      setShown(value)
      return
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 900)
      setShown(value * (1 - (1 - p) ** 3))
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return (
    <figure aria-label={label} role="img" className="relative size-16 shrink-0">
      <svg aria-hidden viewBox="0 0 64 64" className="size-16 -rotate-90">
        <circle cx="32" cy="32" r={R} fill="none" stroke="var(--border)" strokeWidth="6" />
        <circle
          cx="32"
          cy="32"
          r={R}
          fill="none"
          stroke={toneOf(value).stroke}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - shown)}
        />
      </svg>
      <figcaption aria-hidden className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-base leading-none font-black text-foreground tabular-nums">
          {Math.round(shown * 100)}
        </span>
        <span className="text-[10px] font-bold text-muted">{t('overall')}</span>
      </figcaption>
    </figure>
  )
}
