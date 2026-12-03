'use client'

import { useId } from 'react'
import { cn } from '@/shared/lib/cn'
import { NOTE_MAX } from './answer-rules'

export function NoteField({
  label,
  value,
  disabled,
  error,
  placeholder,
  onChange,
}: {
  label: string
  value: string
  disabled: boolean
  error?: string | null | undefined
  placeholder: string
  onChange: (next: string) => void
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <textarea
        id={id}
        rows={2}
        maxLength={NOTE_MAX}
        disabled={disabled}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          'w-full resize-y rounded-lg border bg-surface px-3 py-2 text-[13px] leading-relaxed outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-60',
          error && 'border-st-needs',
        )}
      />
      {error ? (
        <p id={`${id}-error`} className="text-xs font-bold text-st-needs">
          {error}
        </p>
      ) : null}
    </div>
  )
}
