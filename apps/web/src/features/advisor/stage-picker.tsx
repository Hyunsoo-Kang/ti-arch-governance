'use client'

import { ArrowRight, Check } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type CSSProperties, useId } from 'react'
import { cn } from '@/shared/lib/cn'
import type { AdviceStage } from './advice-sections'
import { STAGE_META } from './stage-badge'

const STAGES = ['presales', 'rfp'] as const satisfies readonly AdviceStage[]

/** 단계마다 받는 결과(카드 아래 표시) — 메시지 키 */
const OUTPUTS: Record<AdviceStage, readonly string[]> = {
  presales: ['current', 'directions', 'questions', 'assumptions'],
  rfp: ['principles', 'technologies', 'decisions', 'gaps'],
}

/**
 * 권고 단계 고르기(047): 넣는 것 → 받는 것이 다른 두 갈래라 큰 카드로 나란히 보인다.
 * 고른 카드만 단계 색으로 채우고, 받는 결과가 차례로 떠오른다. 속은 라디오라 화살표 키로 옮겨 간다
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
    <fieldset className="flex flex-col gap-2.5">
      <legend className="mb-2.5 text-xs font-black text-muted">{t('label')}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {STAGES.map((stage) => {
          const meta = STAGE_META[stage]
          const on = value === stage
          const disabled = stage === 'presales' && lockPresales
          return (
            <label
              key={stage}
              className={cn(
                'group relative flex cursor-pointer flex-col gap-3 rounded-2xl p-4 transition-[background-color,box-shadow,transform] duration-300 has-focus-visible:ring-2 has-focus-visible:ring-primary motion-reduce:transition-none',
                on
                  ? cn('bg-background shadow-card ring-2', meta.ring)
                  : 'bg-surface-2/60 hover:-translate-y-0.5',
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
              <span className="flex items-center gap-3">
                <span
                  aria-hidden
                  className={cn(
                    'grid size-10 shrink-0 place-items-center rounded-full transition-colors duration-300',
                    on ? cn(meta.fill, 'text-background') : meta.tag,
                  )}
                >
                  <meta.Icon className="size-5" />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className={cn('text-base font-black', on ? meta.text : 'text-foreground')}>
                    {t(stage)}
                  </span>
                  <span className="text-xs text-muted">{t(`input.${stage}`)}</span>
                </span>
                <span
                  aria-hidden
                  className={cn(
                    'ml-auto grid size-5 place-items-center rounded-full transition-all duration-300',
                    on
                      ? cn(meta.fill, 'scale-100 text-background')
                      : 'scale-75 border-[1.5px] border-muted/50',
                  )}
                >
                  {on ? <Check className="m-ch-in size-3" strokeWidth={4} /> : null}
                </span>
              </span>
              <span className="flex flex-wrap items-center gap-1.5">
                <ArrowRight aria-hidden className={cn('size-3.5', on ? meta.text : 'text-muted')} />
                {OUTPUTS[stage].map((o, i) => (
                  <span
                    key={on ? `${o}-on` : o}
                    style={{ '--d': `${i * 60}ms` } as CSSProperties}
                    className={cn(
                      'rounded-full px-2 py-0.5 text-[11px] font-bold',
                      on ? cn('m-rise', meta.tag) : 'bg-background/70 text-muted',
                    )}
                  >
                    {t(`output.${o}`)}
                  </span>
                ))}
              </span>
            </label>
          )
        })}
      </div>
      <p className="text-xs leading-relaxed text-muted">{t(`caption.${value}`)}</p>
    </fieldset>
  )
}
