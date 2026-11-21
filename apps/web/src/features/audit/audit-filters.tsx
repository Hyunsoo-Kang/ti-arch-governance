'use client'

import { Search } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { KINDS, type Kind, PERIODS, type Period } from './audit-period'

function Segment<V extends string>({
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

export function AuditFilters({
  period,
  kind,
  actor,
  onPeriod,
  onKind,
  onActor,
}: {
  period: Period
  kind: Kind
  actor: string
  onPeriod: (period: Period) => void
  onKind: (kind: Kind) => void
  onActor: (actor: string) => void
}) {
  const t = useTranslations('audit')
  const [draft, setDraft] = useState(actor)
  return (
    <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
      <form
        role="search"
        className="flex w-full max-w-md items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          onActor(draft.trim())
        }}
      >
        <SpringyInput
          label={t('actorSearch')}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          value={draft}
          maxLength={100}
          autoComplete="off"
          size="sm"
          className="min-w-0 flex-1"
          trailing={<Search aria-hidden className="size-4 text-muted" />}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button
          type="submit"
          className="h-9 shrink-0 rounded-full bg-action px-5 text-sm font-bold text-white transition-colors hover:bg-action-hover"
        >
          {t('search')}
        </button>
      </form>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Segment
          label={t('period')}
          options={PERIODS}
          value={period}
          onChange={onPeriod}
          text={(v) => t(`periods.${v}`)}
        />
        <span aria-hidden className="hidden h-6 w-px bg-border xl:block" />
        <Segment
          label={t('kind')}
          options={KINDS}
          value={kind}
          onChange={onKind}
          text={(v) => t(`kinds.${v}`)}
        />
      </div>
    </div>
  )
}
