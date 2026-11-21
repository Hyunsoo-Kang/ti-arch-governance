'use client'

import { cn } from '@/shared/lib/cn'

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
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={option === value}
          onClick={() => onChange(option)}
          className={cn(
            'h-9 rounded-full border px-3.5 text-sm font-bold transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
            option === value
              ? 'border-transparent bg-action text-white'
              : 'text-muted hover:border-muted hover:text-foreground',
          )}
        >
          {text(option)}
        </button>
      ))}
    </div>
  )
}
