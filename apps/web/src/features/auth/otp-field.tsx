'use client'

import { type ClipboardEvent, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { Field } from '@/shared/ui/field'

const CELLS = [0, 1, 2, 3, 4, 5] as const

export function OtpField({
  label,
  hint,
  error,
  value,
  onChange,
  autoFocus = false,
  name,
}: {
  label: string
  hint: string
  error?: string | undefined
  value: string
  onChange: (value: string) => void
  autoFocus?: boolean
  name: string
}) {
  const [focused, setFocused] = useState(false)

  function onPaste(event: ClipboardEvent<HTMLInputElement>) {
    const digits = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (digits.length === 6) {
      event.preventDefault()
      onChange(digits)
    }
  }

  return (
    <Field label={label} hint={hint} error={error}>
      {(props) => (
        <div className="relative">
          <div aria-hidden className="grid grid-cols-6 gap-2">
            {CELLS.map((i) => (
              <span
                key={i}
                className={cn(
                  'relative grid h-14 place-items-center rounded-lg bg-flap font-mono text-2xl font-bold text-flap-ink',
                  'after:absolute after:inset-x-0 after:top-1/2 after:h-0.5 after:bg-flap-line',
                  focused && i === Math.min(value.length, 5) && 'ring-3 ring-cyan/60',
                )}
              >
                <span key={value.charAt(i) || 'empty'} className={value.charAt(i) ? 'm-flap' : undefined}>
                  {value.charAt(i)}
                </span>
              </span>
            ))}
          </div>
          <input
            {...props}
            name={name}
            value={value}
            onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
            onPaste={onPaste}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus={autoFocus}
            className="absolute inset-0 size-full cursor-text rounded-lg bg-transparent text-transparent caret-transparent outline-none selection:bg-transparent"
          />
        </div>
      )}
    </Field>
  )
}
