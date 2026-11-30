'use client'

import { cn } from '@/shared/lib/cn'
import { SlidingMark } from '@/shared/ui/motion/sliding-mark'

export function Segment<V extends string>({
  label,
  options,
  value,
  onChange,
  text,
}: {
  label: string
  options: readonly V[]
  value: V
  onChange: (value: V) => void
  text: (value: V) => string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="relative flex flex-wrap gap-1.5">
      <SlidingMark
        selector='[aria-checked="true"]'
        watch={value}
        className="rounded-full bg-action shadow-sm"
      />
      {options.map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={option === value}
          onClick={() => onChange(option)}
          className={cn(
            'relative z-10 h-9 rounded-full border px-3.5 text-sm font-bold transition-colors duration-300 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
            option === value
              ? 'border-transparent text-white'
              : 'text-muted hover:border-muted hover:text-foreground',
          )}
        >
          {text(option)}
        </button>
      ))}
    </div>
  )
}
