'use client'

import type { Schemas } from '@tig/api-client'
import { BadgeCheck, ChevronDown, Scale } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'

export type ScopeJudgment = Schemas['ScopeJudgmentDto']

const pct = (v: number) => Math.round(v * 100)

/** 신뢰도 한 줄: 이름·백분율·막대(0.9 이상 초록, 0.6 이상 호박, 그 아래 회색) */
export function ConfidenceBar({ label, value, detail }: { label: string; value: number; detail?: string }) {
  const tone = value >= 0.9 ? 'bg-st-accepted' : value >= 0.6 ? 'bg-st-waiver' : 'bg-muted'
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
      <dt className="truncate text-[11px] font-bold text-muted">
        {label}
        {detail ? <span className="font-medium"> · {detail}</span> : null}
      </dt>
      <dd className="font-mono text-xs font-black text-foreground tabular-nums">{pct(value)}%</dd>
      <dd aria-hidden className="col-span-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
        <span
          className={cn('m-grow-x block h-full rounded-full', tone)}
          style={{ width: `${pct(value)}%` }}
        />
      </dd>
    </div>
  )
}

/** 판정 세부: 부문·프로젝트·영역 신뢰도와 판정 모델 */
export function ScopeJudgmentDetail({
  judgment,
  divisionName,
  projectLabel,
}: {
  judgment: ScopeJudgment
  divisionName: (code: string) => string
  projectLabel: (choice: string) => string
}) {
  const t = useTranslations('advisor.scope.judgment')
  const ta = useTranslations('area')
  return (
    <div className="flex flex-col gap-3">
      <dl className="flex flex-col gap-2.5">
        <ConfidenceBar
          label={t('division')}
          detail={divisionName(judgment.division.code)}
          value={judgment.division.confidence}
        />
        <ConfidenceBar
          label={t('project')}
          detail={projectLabel(judgment.project.choice)}
          value={judgment.project.confidence}
        />
      </dl>
      <dl className="flex flex-col gap-2.5 border-t pt-3">
        {(['AA', 'TA', 'DA'] as const).map((a) => (
          <ConfidenceBar key={a} label={ta(a)} value={judgment.areas[a]} />
        ))}
      </dl>
      <p className="font-mono text-[10px] text-muted">{t('model', { model: judgment.model })}</p>
    </div>
  )
}

/** 범위 확인 카드의 AI 제안 옆: 판정 신뢰도와, 판정이 제안과 다르면 그 사실 */
export function ProposalConfidence({
  judgment,
  divisionName,
  projectLabel,
}: {
  judgment: ScopeJudgment
  divisionName: (code: string) => string
  projectLabel: (choice: string) => string
}) {
  const t = useTranslations('advisor.scope.judgment')
  return (
    <div className="flex flex-col gap-3 rounded-lg bg-background/80 p-3">
      <p className="flex items-center gap-1.5 text-[11px] font-bold text-muted">
        <Scale aria-hidden className="size-3.5" />
        {t('title', { n: pct(judgment.confidence) })}
      </p>
      {!judgment.agrees ? (
        <p className="text-xs leading-relaxed text-st-waiver">
          {t('disagree', {
            division: divisionName(judgment.division.code),
            project: projectLabel(judgment.project.choice),
          })}
        </p>
      ) : null}
      <ScopeJudgmentDetail judgment={judgment} divisionName={divisionName} projectLabel={projectLabel} />
    </div>
  )
}

/** 요청 머리 칩: "AI가 범위를 확정함 · 신뢰도 n%" — 눌러 세부를 펼친다 */
export function AutoScopeChip({
  judgment,
  reason,
  divisionName,
  projectLabel,
}: {
  judgment: ScopeJudgment
  reason: string
  divisionName: (code: string) => string
  projectLabel: (choice: string) => string
}) {
  const t = useTranslations('advisor.scope.judgment')
  return (
    <li className="relative">
      <details className="group/auto">
        <summary className="inline-flex h-7 cursor-pointer list-none items-center gap-1.5 rounded-full bg-st-accepted/10 px-2.5 text-xs font-bold text-st-accepted focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none [&::-webkit-details-marker]:hidden">
          <BadgeCheck aria-hidden className="size-3.5" />
          {t('auto', { n: pct(judgment.confidence) })}
          <ChevronDown aria-hidden className="size-3.5 transition-transform group-open/auto:rotate-180" />
        </summary>
        <div className="m-rise absolute top-9 left-0 z-30 flex w-72 flex-col gap-3 rounded-2xl border bg-surface p-4 shadow-card">
          <p className="text-xs leading-relaxed text-muted">{t('autoHint')}</p>
          {reason ? (
            <div className="flex flex-col gap-0.5">
              <p className="text-[11px] font-bold text-muted">{t('reason')}</p>
              <p className="text-sm leading-relaxed text-foreground">{reason}</p>
            </div>
          ) : null}
          <ScopeJudgmentDetail judgment={judgment} divisionName={divisionName} projectLabel={projectLabel} />
        </div>
      </details>
    </li>
  )
}
