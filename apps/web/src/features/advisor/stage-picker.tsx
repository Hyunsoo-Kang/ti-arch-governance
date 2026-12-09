'use client'

import { useTranslations } from 'next-intl'
import { useId } from 'react'
import { cn } from '@/shared/lib/cn'
import type { AdviceStage } from './advice-sections'
import { STAGE_META } from './stage-badge'

const STAGES = ['presales', 'rfp', 'proposal'] as const satisfies readonly AdviceStage[]

/**
 * 권고 단계 고르기(047): 넣는 것과 받는 것이 다른 두 갈래를 나란히 글로 보인다.
 * 속은 라디오라 화살표 키로 옮겨 간다
 */
export function StagePicker({
  value,
  onChange,
  lockPresales,
}: {
  value: AdviceStage
  onChange: (stage: AdviceStage) => void
  /** 사전영업을 이어가는 중이면 RFP만 된다 */
  lockPresales: boolean
}) {
  const t = useTranslations('advisor.new.stage')
  const name = useId()
  return (
    <fieldset className="flex flex-col">
      <legend className="mb-2 text-xs font-bold text-muted">{t('label')}</legend>
      <div className="grid overflow-hidden rounded-xl border sm:grid-cols-3 sm:divide-x max-sm:divide-y">
        {STAGES.map((stage) => {
          const on = value === stage
          const disabled = stage === 'presales' && lockPresales
          return (
            <label
              key={stage}
              className={cn(
                'flex cursor-pointer flex-col gap-1 px-4 py-3 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-primary has-focus-visible:ring-inset',
                on ? 'bg-background' : 'hover:bg-surface-2/60',
                disabled && 'pointer-events-none opacity-45',
              )}
            >
              <input
                type="radio"
                name={name}
                value={stage}
                checked={on}
                disabled={disabled}
                onChange={() => onChange(stage)}
                className="sr-only"
              />
              <span className="flex items-center gap-2">
                <span
                  aria-hidden
                  className={cn(
                    'grid size-3.5 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors',
                    on ? 'border-current' : 'border-muted/60',
                    on && STAGE_META[stage].text,
                  )}
                >
                  {on ? <span className={cn('size-1.5 rounded-full', STAGE_META[stage].fill)} /> : null}
                </span>
                <span className={cn('text-sm', on ? 'font-black text-foreground' : 'font-bold text-muted')}>
                  {t(stage)}
                </span>
              </span>
              <span className="pl-5.5 text-xs leading-relaxed text-muted">{t(`gives.${stage}`)}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
