'use client'

import { CircleCheck, KeyRound, Lock, Minus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type KeyboardEvent, useRef } from 'react'
import { cn } from '@/shared/lib/cn'

export interface ProviderOption<T extends string> {
  value: T
  label: string
  /** 제공자 이름 첫 글자 같은 짧은 표식. 없으면 '대체 없음' 같은 빈 선택지로 그린다 */
  mark?: string
  /** 카드 아래 보조 글(모델 ID 등) */
  detail?: string
  /** 키가 설정됐는지. undefined면 키 표시를 하지 않는다 */
  keyed?: boolean
}

/**
 * 제공자 선택 카드(radiogroup). 키가 없는 제공자는 자물쇠와 '키 없음'으로 막힌 상태를 보이고 고를 수 없다.
 * 방향키로 옮기며 고른 카드만 탭 순서에 든다.
 */
export function ProviderOptions<T extends string>({
  label,
  value,
  options,
  onChange,
  compact = false,
}: {
  label: string
  value: T
  options: readonly ProviderOption<T>[]
  onChange: (value: T) => void
  compact?: boolean
}) {
  const t = useTranslations('advisor.settings')
  const rootRef = useRef<HTMLDivElement>(null)
  const usable = options.filter((o) => o.keyed !== false)
  const move = (event: KeyboardEvent, step: number) => {
    event.preventDefault()
    const i = usable.findIndex((o) => o.value === value)
    const next = usable[(i + step + usable.length) % usable.length]
    if (!next) return
    onChange(next.value)
    rootRef.current?.querySelector<HTMLElement>(`[data-value="${CSS.escape(next.value)}"]`)?.focus()
  }

  return (
    <div
      ref={rootRef}
      role="radiogroup"
      aria-label={label}
      className={cn('grid gap-2', compact ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}
    >
      {options.map((o) => {
        const on = o.value === value
        const locked = o.keyed === false
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            data-value={o.value}
            aria-checked={on}
            disabled={locked}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight' || event.key === 'ArrowDown') move(event, 1)
              if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') move(event, -1)
            }}
            className={cn(
              'group relative flex items-center gap-3 rounded-xl border text-left transition-[background-color,border-color,box-shadow,transform] duration-300',
              compact ? 'px-3 py-2.5' : 'px-4 py-3.5',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]',
              on
                ? 'border-primary bg-primary/8 shadow-[0_0_0_3px_color-mix(in_srgb,var(--primary)_14%,transparent)]'
                : 'bg-background enabled:hover:-translate-y-px enabled:hover:border-muted',
              locked && 'cursor-not-allowed border-dashed bg-surface',
            )}
          >
            <span
              aria-hidden
              className={cn(
                'grid shrink-0 place-items-center rounded-lg font-black transition-colors duration-300',
                compact ? 'size-7 text-xs' : 'size-10 text-base',
                locked ? 'bg-surface-2 text-muted' : on ? 'bg-primary text-white' : 'bg-primary/10 text-link',
              )}
            >
              {o.mark ?? <Minus className="size-3.5" />}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className={cn('truncate text-sm font-bold', locked ? 'text-muted' : 'text-foreground')}>
                {o.label}
              </span>
              {o.keyed !== undefined ? (
                <span
                  className={cn(
                    'flex items-center gap-1 text-[11px] font-bold',
                    o.keyed ? 'text-st-accepted' : 'text-muted',
                  )}
                >
                  {o.keyed ? (
                    <KeyRound aria-hidden className="size-3" />
                  ) : (
                    <Lock aria-hidden className="size-3" />
                  )}
                  {o.keyed ? t('status.keyOk') : t('providerUnconfigured')}
                </span>
              ) : null}
              {o.detail ? (
                <span className="truncate font-mono text-[11px] text-muted">{o.detail}</span>
              ) : null}
            </span>
            {on ? <CircleCheck aria-hidden className="m-check-pop size-4 shrink-0 text-link" /> : null}
          </button>
        )
      })}
    </div>
  )
}
