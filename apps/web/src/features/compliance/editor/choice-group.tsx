'use client'

import type { LucideIcon } from 'lucide-react'
import { type KeyboardEvent, useRef } from 'react'
import { cn } from '@/shared/lib/cn'

export interface ChoiceOption<V extends string> {
  value: V
  label: string
  icon: LucideIcon
  on: string
}

/** 고르지 않았으면 첫 칸이 탭 자리를 갖는다 */
export function ChoiceGroup<V extends string>({
  label,
  options,
  value,
  disabled,
  onChange,
}: {
  label: string
  options: readonly ChoiceOption<V>[]
  value: V | null
  disabled: boolean
  onChange: (next: V) => void
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const index = options.findIndex((o) => o.value === value)
  const move = (to: number) => {
    const next = (to + options.length) % options.length
    const option = options[next]
    if (!option) return
    onChange(option.value)
    refs.current[next]?.focus()
  }
  const onKey = (event: KeyboardEvent, at: number) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') move(at + 1)
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') move(at - 1)
    else if (event.key === 'Home') move(0)
    else if (event.key === 'End') move(options.length - 1)
    else return
    event.preventDefault()
  }
  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled || undefined}
      className="inline-flex shrink-0 flex-wrap gap-1 rounded-full bg-surface-2/60 p-1"
    >
      {options.map((option, at) => {
        const on = value === option.value
        const Icon = option.icon
        return (
          <button
            key={option.value}
            ref={(el) => {
              refs.current[at] = el
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (index === -1 && at === 0) ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKey(event, at)}
            className={cn(
              'inline-flex h-8 items-center gap-1 rounded-full border border-transparent px-3 text-xs font-bold transition-all duration-200 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:cursor-not-allowed motion-reduce:transition-none',
              on
                ? cn(option.on, 'scale-[1.04] shadow-card')
                : 'text-muted hover:bg-background hover:text-foreground disabled:hover:bg-transparent',
            )}
          >
            <Icon aria-hidden className="size-3.5" strokeWidth={3} />
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
