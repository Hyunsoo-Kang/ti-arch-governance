'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { Check, FileWarning, Sparkles } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { cn } from '@/shared/lib/cn'
import { formatKstDateTime } from '@/shared/lib/datetime'
import { Button } from '@/shared/ui/button'
import { Alert } from '@/shared/ui/field'
import { SegmentedControl } from '@/shared/ui/motion/segmented-control'
import { QueryError } from '@/shared/ui/query-error'
import { type JudgmentValue } from './answer-rules'
import { JUDGMENT_TONE } from './answer-tones'
import type { PrejudgeOrder } from './prejudge-order'
import { complianceQueries } from '../queries'

export type Suggestion = Schemas['ComplianceSuggestionDto'] & { choice: JudgmentValue }

/** 서버 기준표 점수와 같은 문턱 */
const LOW_CONFIDENCE = 0.5
const EVIDENCE_NO = 0.3
const pct = (v: number) => Math.round(v * 100)

export function usePrejudgment(code: string, versionNo: number, enabled: boolean) {
  const client = useQueryClient()
  const latest = useQuery({ ...complianceQueries.prejudgment(code, versionNo), enabled })
  const run = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/api/v1/advisor/compliance/assessments/{code}/versions/{versionNo}/prejudgment', {
          params: { path: { code, versionNo } },
        }),
      ),
    onSuccess: (data) => client.setQueryData(complianceQueries.prejudgment(code, versionNo).queryKey, data),
  })
  const suggestions = new Map(
    (latest.data?.suggestions ?? []).map((s) => [s.itemKey, s as Suggestion] as const),
  )
  return { latest: latest.data, latestQuery: latest, suggestions, run }
}

export function PrejudgeBar({
  prejudgment,
  canRun,
  order,
  onOrder,
}: {
  prejudgment: ReturnType<typeof usePrejudgment>
  canRun: boolean
  order: PrejudgeOrder
  onOrder: (order: PrejudgeOrder) => void
}) {
  const t = useTranslations('compliance.editor.prejudge')
  const { latest, latestQuery, suggestions, run } = prejudgment
  const has = suggestions.size > 0
  return (
    <section
      aria-labelledby="cmp-prejudge"
      className="flex flex-col gap-3 rounded-2xl bg-primary/6 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0">
        <h2 id="cmp-prejudge" className="flex items-center gap-1.5 text-sm font-black text-brand">
          <Sparkles aria-hidden className="size-4" />
          {t('run')}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          {latest?.createdAt
            ? t('last', { at: formatKstDateTime(latest.createdAt), n: suggestions.size })
            : t('lead')}
        </p>
        {/* 지난 사전 판정을 못 읽었는데 '아직 없음'처럼 보이면 다시 돌리게 되니 실패를 알린다 */}
        <QueryError query={latestQuery} compact className="mt-2" />
        {run.isError ? (
          <div className="mt-2">
            <Alert tone="error">{t('failed')}</Alert>
          </div>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {has ? (
          <SegmentedControl
            label={t('sortLabel')}
            size="sm"
            tone="soft"
            value={order}
            onChange={onOrder}
            options={[
              { value: 'items', label: t('sortDefault') },
              { value: 'lowFirst', label: t('sortLowFirst') },
            ]}
          />
        ) : null}
        {canRun ? (
          <Button
            type="button"
            variant="outline"
            className="rounded-full whitespace-nowrap"
            disabled={run.isPending}
            onClick={() => run.mutate()}
          >
            <Sparkles aria-hidden className={cn('size-4', run.isPending && 'm-bob')} />
            {run.isPending ? t('running') : has ? t('rerun') : t('run')}
          </Button>
        ) : null}
      </div>
    </section>
  )
}

/** 누르면 기존 판정 흐름으로 그 값을 고른다(자동으로 고르지 않는다) */
export function SuggestionChip({
  suggestion,
  current,
  disabled,
  onApply,
}: {
  suggestion: Suggestion
  current: JudgmentValue | null
  disabled: boolean
  onApply: (value: JudgmentValue) => void
}) {
  const t = useTranslations('compliance.editor')
  const value = t(`judgment.${suggestion.choice}`)
  const confidence = pct(suggestion.confidence)
  const low = suggestion.confidence < LOW_CONFIDENCE
  const tone = JUDGMENT_TONE[suggestion.choice]
  const Icon = tone.icon
  const same = current === suggestion.choice
  const weakEvidence = suggestion.evidenceSupport !== null && suggestion.evidenceSupport < EVIDENCE_NO
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        disabled={disabled || same}
        onClick={() => onApply(suggestion.choice)}
        aria-label={same ? undefined : t('prejudge.chipApply', { value, pct: confidence })}
        className={cn(
          'inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-colors',
          low ? 'bg-surface-2 text-muted' : tone.soft,
          !disabled && !same && 'hover:ring-2 hover:ring-current/25 focus-visible:ring-2',
          (disabled || same) && 'cursor-default',
        )}
      >
        <Sparkles aria-hidden className="size-3" />
        {t('prejudge.chip', { value, pct: confidence })}
        {same ? <Check aria-hidden className="size-3" /> : <Icon aria-hidden className="size-3" />}
      </button>
      {same ? <span className="text-[11px] text-muted">{t('prejudge.applied')}</span> : null}
      {low ? (
        <span className="rounded-full bg-st-needs/12 px-2 py-0.5 text-[11px] font-bold text-st-needs">
          {t('prejudge.lowConfidence')}
        </span>
      ) : null}
      {weakEvidence ? (
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-st-needs">
          <FileWarning aria-hidden className="size-3" />
          {t('prejudge.evidenceWeak', { pct: pct(suggestion.evidenceSupport ?? 0) })}
        </span>
      ) : null}
    </div>
  )
}
