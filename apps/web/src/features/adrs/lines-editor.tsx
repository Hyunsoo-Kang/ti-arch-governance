'use client'

import { Plus, X } from 'lucide-react'
import { useId } from 'react'
import { cn } from '@/shared/lib/cn'

export const LINES_MAX = 20
export const LINE_MAX = 500

/**
 * 한 줄씩 적는 목록(결정 동인·장단점·결과). 빈 줄은 저장할 때 빠진다.
 * Enter로 다음 줄을 추가하고, 빈 줄에서 Backspace로 지운다.
 */
export function LinesEditor({
  label,
  hint,
  value,
  onChange,
  disabled,
  placeholder,
  addLabel,
  removeLabel,
  tone,
  compact,
}: {
  label: string
  hint?: string
  value: string[]
  onChange: (next: string[]) => void
  disabled: boolean
  placeholder: string
  addLabel: string
  removeLabel: (index: number) => string
  tone?: 'positive' | 'negative' | 'risk'
  compact?: boolean
}) {
  const id = useId()
  const focus = (index: number) =>
    window.requestAnimationFrame(() => document.getElementById(`${id}-${index}`)?.focus())
  const add = (at = value.length) => {
    if (value.length >= LINES_MAX) return
    onChange([...value.slice(0, at), '', ...value.slice(at)])
    focus(at)
  }
  const dot = { positive: 'bg-st-accepted', negative: 'bg-st-rejected', risk: 'bg-st-needs' }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className={cn('font-black text-brand', compact ? 'text-[13px]' : 'text-sm')}>{label}</legend>
      {hint ? <p className="-mt-1 text-xs text-muted">{hint}</p> : null}
      {value.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {value.map((line, index) => (
            <li key={index} className="flex items-center gap-2">
              <span
                aria-hidden
                className={cn('size-1.5 shrink-0 rounded-full', tone ? dot[tone] : 'bg-muted/60')}
              />
              <input
                id={`${id}-${index}`}
                value={line}
                maxLength={LINE_MAX}
                disabled={disabled}
                placeholder={placeholder}
                aria-label={`${label} ${index + 1}`}
                onChange={(event) => onChange(value.map((v, i) => (i === index ? event.target.value : v)))}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing) return
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    add(index + 1)
                  } else if (event.key === 'Backspace' && line === '' && value.length > 0) {
                    event.preventDefault()
                    onChange(value.filter((_, i) => i !== index))
                    if (index > 0) focus(index - 1)
                  }
                }}
                className="h-9 min-w-0 flex-1 rounded-lg border bg-background px-3 text-[13px] focus:border-primary focus:outline-none disabled:bg-surface"
              />
              {disabled ? null : (
                <button
                  type="button"
                  aria-label={removeLabel(index)}
                  onClick={() => onChange(value.filter((_, i) => i !== index))}
                  className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-foreground"
                >
                  <X aria-hidden className="size-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {disabled || value.length >= LINES_MAX ? null : (
        <button
          type="button"
          onClick={() => add()}
          className="inline-flex h-8 w-fit items-center gap-1.5 rounded-full px-2.5 text-xs font-bold text-link hover:bg-primary/8"
        >
          <Plus aria-hidden className="size-3.5" />
          {addLabel}
        </button>
      )}
    </fieldset>
  )
}
