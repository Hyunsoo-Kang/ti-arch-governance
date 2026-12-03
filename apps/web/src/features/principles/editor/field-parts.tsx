'use client'

import { Check, CircleDashed } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { type ReactNode, useId } from 'react'
import { cn } from '@/shared/lib/cn'
import type { SectionId } from './actionable-draft'

const inputBox =
  'w-full rounded-xl border bg-background px-3.5 py-2.5 text-[15px] leading-7 transition-colors placeholder:text-muted/70 focus:border-primary focus:outline-none disabled:opacity-60 aria-invalid:border-danger'

export function Count({ id, used, max }: { id: string; used: number; max: number }) {
  const t = useTranslations('principles.editor')
  return (
    <span
      id={id}
      className={cn('text-[11px] tabular-nums', used >= max ? 'font-bold text-danger' : 'text-muted')}
    >
      {t('count', { count: used, max })}
    </span>
  )
}

export function Need({ required, done }: { required: boolean; done: boolean }) {
  const t = useTranslations('principles.editor.v2')
  if (!required)
    return (
      <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-bold text-muted">
        {t('optional')}
      </span>
    )
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold transition-colors duration-300 motion-reduce:transition-none',
        done ? 'bg-st-accepted/12 text-st-accepted' : 'bg-st-needs/14 text-st-needs',
      )}
    >
      {done ? (
        <Check aria-hidden strokeWidth={3} className="size-3" />
      ) : (
        <CircleDashed aria-hidden strokeWidth={2.5} className="size-3" />
      )}
      {done ? t('filled') : t('required')}
    </span>
  )
}

export function EditorSection({
  id,
  n,
  title,
  guide,
  need,
  error,
  children,
}: {
  id: SectionId
  n: number
  title: string
  guide: string
  need: ReactNode
  error?: string | undefined
  children: ReactNode
}) {
  return (
    <section
      id={`section-${id}`}
      aria-labelledby={`section-${id}-title`}
      className="grid scroll-mt-32 gap-4 border-t pt-7 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10"
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden
            className="font-mono text-xs font-semibold tracking-[0.2em] text-muted tabular-nums"
          >
            {String(n).padStart(2, '0')}
          </span>
          <h2 id={`section-${id}-title`} className="text-base font-black text-brand">
            {title}
          </h2>
          {need}
        </div>
        <p className="text-xs leading-relaxed text-muted">{guide}</p>
        {error ? (
          <p role="alert" className="text-xs font-bold text-danger">
            {error}
          </p>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-col gap-5">{children}</div>
    </section>
  )
}

export function TextBox({
  label,
  value,
  onChange,
  max,
  placeholder,
  rows = 3,
  error,
  disabled,
  required = false,
  large = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  max: number
  placeholder: string
  rows?: number
  error?: string | undefined
  disabled: boolean
  required?: boolean
  large?: boolean
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold text-foreground">
        {label}
        {required ? (
          <span aria-hidden className="ml-1 text-st-needs">
            *
          </span>
        ) : null}
      </label>
      <textarea
        id={id}
        value={value}
        rows={rows}
        maxLength={max}
        placeholder={placeholder}
        disabled={disabled}
        aria-required={required || undefined}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={`${id}-count`}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          inputBox,
          'resize-y [field-sizing:content]',
          large && 'text-lg leading-8 font-semibold tracking-[-0.01em]',
        )}
      />
      <div className="flex justify-between gap-2">
        <span className="text-xs text-danger" role={error ? 'alert' : undefined}>
          {error}
        </span>
        <Count id={`${id}-count`} used={value.length} max={max} />
      </div>
    </div>
  )
}
