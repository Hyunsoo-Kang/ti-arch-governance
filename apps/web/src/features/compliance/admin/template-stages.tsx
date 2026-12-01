'use client'

import type { Schemas } from '@tig/api-client'
import { Plus, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { LoadingButton, type LoadingState } from '@/shared/ui/motion/loading-button'
import { type Area, AreaRadio, newKey } from './template-items'

export const STAGES_MAX = 5

export interface DraftStage {
  key: string
  name: string
  area: Area
}

export const stagesDraftOf = (line: Schemas['ApprovalLineDto'] | null): DraftStage[] =>
  (line?.stages ?? []).map((s) => ({ key: newKey('s'), name: s.name, area: s.area }))
export const stagesSignature = (stages: DraftStage[]) =>
  JSON.stringify(stages.map((s) => [s.name.trim(), s.area]))
export const stagesValid = (stages: DraftStage[]) =>
  stages.length >= 1 && stages.length <= STAGES_MAX && stages.every((s) => s.name.trim())
export const stagesInput = (stages: DraftStage[]) =>
  stages.map((s) => ({ name: s.name.trim(), area: s.area }))

/** 결재선 틀 편집기(T076, 005 결재선 편집기와 같은 모양): 1~5단계, 위쪽 레일이 고친 그대로 미리 보여 준다 */
export function StagesEditor({
  stages,
  disabled,
  onChange,
}: {
  stages: DraftStage[]
  disabled: boolean
  onChange: (next: DraftStage[]) => void
}) {
  const t = useTranslations('compliance.admin.line')
  const areaLabel = (a: Area) => a ?? t('anyArea')
  const update = (key: string, patch: Partial<DraftStage>) =>
    onChange(stages.map((s) => (s.key === key ? { ...s, ...patch } : s)))
  return (
    <div className="flex flex-col gap-5">
      <ol
        aria-label={t('preview')}
        className="relative grid rounded-2xl border bg-background px-2 pt-5 pb-4"
        style={{ gridTemplateColumns: `repeat(${Math.max(stages.length, 1)}, minmax(0, 1fr))` }}
      >
        {stages.map((stage, index) => (
          <li
            key={stage.key}
            className="relative flex flex-col items-center px-1 text-center animate-in fade-in zoom-in-95"
          >
            {index < stages.length - 1 ? (
              <span
                aria-hidden
                className="absolute top-5 left-1/2 h-0.5 w-full bg-gradient-to-r from-primary to-primary/40"
              />
            ) : null}
            <span className="relative z-10 grid size-10 place-items-center rounded-full bg-primary text-sm font-black text-white shadow-card">
              {index + 1}
            </span>
            <span className="mt-2 max-w-full truncate text-[13px] font-black text-brand">
              {stage.name || '—'}
            </span>
            <span className="text-[11px] text-muted">{areaLabel(stage.area)}</span>
          </li>
        ))}
      </ol>
      <ol className="flex flex-col gap-2">
        {stages.map((stage, index) => (
          <li
            key={stage.key}
            className="flex flex-wrap items-center gap-3 rounded-2xl border bg-background p-3"
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-black text-brand">
              {index + 1}
            </span>
            <input
              aria-label={`${index + 1}. ${t('stageName')}`}
              placeholder={t('stageName')}
              maxLength={40}
              disabled={disabled}
              value={stage.name}
              onChange={(event) => update(stage.key, { name: event.target.value })}
              className={cn(
                'h-9 min-w-40 flex-1 rounded-lg border bg-surface px-3 text-[13px] font-bold outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-60',
                !stage.name.trim() && 'border-st-needs/60',
              )}
            />
            <AreaRadio
              label={`${index + 1}. ${t('stageArea')}`}
              value={stage.area}
              anyLabel={t('anyArea')}
              disabled={disabled}
              onChange={(area) => update(stage.key, { area })}
            />
            {!disabled && stages.length > 1 ? (
              <button
                type="button"
                aria-label={t('remove', { n: index + 1 })}
                onClick={() => onChange(stages.filter((s) => s.key !== stage.key))}
                className="grid size-7 place-items-center rounded-full text-muted hover:bg-danger/10 hover:text-danger"
              >
                <X aria-hidden className="size-4" />
              </button>
            ) : null}
          </li>
        ))}
      </ol>
      {!disabled && stages.length < STAGES_MAX ? (
        <button
          type="button"
          onClick={() => onChange([...stages, { key: newKey('s'), name: '', area: null }])}
          className="flex items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed p-3 text-sm font-black text-muted transition-colors hover:border-primary/50 hover:text-brand"
        >
          <Plus aria-hidden className="size-4" />
          {t('add')}
        </button>
      ) : null}
      <p className="text-xs text-muted">{t('hint')}</p>
    </div>
  )
}

/** 발행 막대: 바뀐 게 있으면 떠올라 아래에 붙고, 다음 버전 번호를 보여 준다 */
export function PublishBar({
  dirty,
  state,
  disabled,
  label,
  successLabel,
  message,
  onPublish,
}: {
  dirty: boolean
  state: LoadingState
  disabled: boolean
  label: string
  successLabel: string
  message: string
  onPublish: () => void
}) {
  return (
    <div
      className={cn(
        'z-10 flex items-center gap-3 rounded-2xl border p-3 pl-4 backdrop-blur transition-all duration-500',
        dirty ? 'sticky bottom-4 border-primary/40 bg-surface/95 shadow-card' : 'bg-surface/70',
      )}
    >
      <span className="relative flex size-2.5">
        {dirty ? (
          <span className="absolute inset-0 rounded-full bg-st-review motion-safe:animate-ping" />
        ) : null}
        <span className={cn('relative size-2.5 rounded-full', dirty ? 'bg-st-review' : 'bg-st-accepted')} />
      </span>
      <span className="min-w-0 flex-1 text-xs font-bold text-muted" aria-live="polite">
        {message}
      </span>
      <div className="w-44">
        <LoadingButton
          type="button"
          state={state}
          successLabel={successLabel}
          disabled={disabled}
          onClick={onPublish}
        >
          {label}
        </LoadingButton>
      </div>
    </div>
  )
}
