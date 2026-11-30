'use client'

import type { Schemas } from '@tig/api-client'
import { ArrowUpRight, Check, Clock, Flag, Hourglass, Plus, X } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { cn } from '@/shared/lib/cn'

type GateStatus = Schemas['GateStatusDto']
type State = GateStatus['state']

const PASSED: readonly State[] = ['pass', 'conditional']
const MOVING: readonly State[] = ['in_review', 'draft']

const STATION: Record<State, string> = {
  pass: 'bg-st-accepted text-white',
  conditional: 'bg-st-needs text-white',
  in_review: 'bg-st-review text-white',
  rejected: 'bg-st-rejected text-white',
  draft: 'bg-surface text-st-review ring-2 ring-inset ring-st-review/60',
  waiting_previous: 'bg-surface text-muted border-2 border-dashed border-muted/40',
  not_requested: 'bg-surface text-muted ring-1 ring-inset ring-muted/40',
  discarded: 'bg-surface-2 text-muted',
}

const LABEL_TONE: Record<State, string> = {
  pass: 'text-st-accepted',
  conditional: 'text-st-needs',
  in_review: 'text-st-review',
  rejected: 'text-st-rejected',
  draft: 'text-st-review',
  waiting_previous: 'text-muted',
  not_requested: 'text-muted',
  discarded: 'text-muted',
}

function StationIcon({ state, order }: { state: State; order: number }) {
  if (state === 'pass') return <Check aria-hidden className="size-6" strokeWidth={3} />
  if (state === 'conditional') return <Flag aria-hidden className="size-5" strokeWidth={2.5} />
  if (state === 'rejected') return <X aria-hidden className="size-6" strokeWidth={3} />
  if (state === 'in_review') return <Clock aria-hidden className="size-5" strokeWidth={2.5} />
  if (state === 'waiting_previous') return <Hourglass aria-hidden className="size-5" />
  return <span className="text-lg font-black">{order}</span>
}

/**
 * 시스템 게이트 현황(005 FR-033): 회차의 게이트를 노선처럼 잇는다. 통과한 구간은 차례로 차오르고,
 * 결재 중인 게이트 앞 구간은 흐르는 점선, 역은 숨 쉬듯 빛난다. 역을 누르면 그 리뷰로 간다.
 */
export function GateProgress({
  gates,
  systemId,
  systemName,
  canCreate,
}: {
  gates: GateStatus[]
  systemId: string
  systemName: string
  canCreate: boolean
}) {
  const t = useTranslations('reviews.gates')
  const ts = useTranslations('reviews.gateState')
  const tst = useTranslations('reviews.stage')
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setReady(true))
    return () => window.cancelAnimationFrame(id)
  }, [])
  const passed = gates.filter((g) => PASSED.includes(g.state)).length
  const pct = gates.length === 0 ? 0 : (passed / gates.length) * 100

  return (
    <section
      aria-labelledby="gate-progress-title"
      className="relative overflow-hidden rounded-3xl border bg-surface px-5 pt-5 pb-7 shadow-card"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="gate-progress-title" className="text-base font-black text-brand">
          {t('title')}
        </h2>
        <div className="flex min-w-48 flex-col items-end gap-1.5">
          <span className="text-2xl leading-none font-black text-brand tabular-nums">
            {passed}
            <span className="text-sm font-bold text-muted"> / {gates.length}</span>
          </span>
          <span aria-hidden className="h-1.5 w-48 overflow-hidden rounded-full bg-surface-2">
            <span
              className="block h-full rounded-full bg-st-accepted transition-[width] duration-1000 ease-out motion-reduce:transition-none"
              style={{ width: ready ? `${pct}%` : '0%' }}
            />
          </span>
          <span className="text-xs text-muted">{t('passed', { passed, total: gates.length })}</span>
        </div>
      </div>

      <ol aria-label={t('title')} className="mt-8 flex gap-0 overflow-x-auto pb-2">
        {gates.map((g, index) => {
          const next = gates[index + 1]
          const filled = PASSED.includes(g.state)
          const flowing = next !== undefined && filled && MOVING.includes(next.state)
          const review = g.review
          const openFindings = review
            ? review.findingCounts.open.high +
              review.findingCounts.open.medium +
              review.findingCounts.open.low
            : 0
          const done = review?.stages.filter((s) => s.decision === 'approved').length ?? 0
          const station = (
            <span
              className={cn(
                'relative z-10 grid size-14 place-items-center rounded-full shadow-card transition-transform duration-300 group-hover:scale-110 group-focus-visible:ring-4 group-focus-visible:ring-primary/40',
                STATION[g.state],
              )}
            >
              {g.state === 'in_review' ? (
                <span
                  aria-hidden
                  className="absolute inset-0 rounded-full bg-st-review/40 motion-safe:animate-ping"
                />
              ) : null}
              <span className="relative">
                <StationIcon state={g.state} order={index + 1} />
              </span>
            </span>
          )
          const body = (
            <>
              {station}
              <span className="mt-3 text-sm font-black text-brand">{g.gate.name}</span>
              <span className={cn('text-xs font-bold', LABEL_TONE[g.state])}>{ts(g.state)}</span>
              {review && g.state === 'in_review' && review.stageCount > 0 ? (
                <span className="mt-1 text-[11px] font-bold text-muted tabular-nums">
                  {tst('of', { n: review.currentStage ?? done, total: review.stageCount })}
                </span>
              ) : null}
              {openFindings > 0 ? (
                <span
                  className={cn(
                    'mt-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold',
                    review && review.findingCounts.open.high > 0
                      ? 'bg-st-rejected/12 text-st-rejected'
                      : 'bg-st-needs/14 text-st-needs',
                  )}
                >
                  {t('open', { count: openFindings })}
                </span>
              ) : null}
              {review ? (
                <span className="mt-2 inline-flex items-center gap-0.5 font-mono text-[11px] text-muted group-hover:text-primary">
                  {review.code}
                  <ArrowUpRight aria-hidden className="size-3" />
                </span>
              ) : null}
            </>
          )
          return (
            <li
              key={g.gate.id}
              className="relative flex min-w-40 flex-1 flex-col items-center px-2 text-center"
            >
              {next ? (
                <span aria-hidden className="absolute top-7 left-1/2 h-1 w-full rounded-full bg-surface-2">
                  {flowing ? (
                    <span className="m-dash-flow block h-full w-full text-st-review/70" />
                  ) : (
                    <span
                      className={cn(
                        'block h-full origin-left rounded-full bg-st-accepted transition-transform duration-700 ease-out motion-reduce:transition-none',
                        filled && ready && PASSED.includes(next.state) ? 'scale-x-100' : 'scale-x-0',
                      )}
                      style={{ transitionDelay: `${index * 220}ms` }}
                    />
                  )}
                </span>
              ) : null}
              {review ? (
                <Link
                  href={`/reviews/${review.code}`}
                  aria-label={`${g.gate.name} · ${ts(g.state)} · ${review.code}`}
                  className="group flex flex-col items-center rounded-2xl px-2 pb-2 outline-none"
                >
                  {body}
                </Link>
              ) : (
                <div className="flex flex-col items-center px-2 pb-2">
                  {body}
                  {canCreate && g.state === 'not_requested' ? (
                    <Link
                      href={`/reviews/new?systemId=${systemId}&systemName=${encodeURIComponent(systemName)}`}
                      className="mt-2 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold text-link hover:bg-background"
                    >
                      <Plus aria-hidden className="size-3" />
                      {t('start')}
                    </Link>
                  ) : null}
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
