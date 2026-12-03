'use client'

import type { Schemas } from '@tig/api-client'
import { Check, Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { SpringyInput } from '@/shared/ui/motion/springy-input'
import { MonthRangePicker } from '@/shared/ui/month-range-picker'
import { Skeleton } from '@/shared/ui/skeleton'
import { type CycleChoice, monthOf, periodText } from './cycle-choice'

type Cycle = Schemas['CycleDto']

export function CyclePicker({
  pending,
  cycles,
  chosen,
  name,
  range,
  onChoose,
  onNameChange,
  onRangeChange,
}: {
  pending: boolean
  cycles: Cycle[]
  chosen: CycleChoice | null
  name: string
  range: { start: string; end: string }
  onChoose: (choice: CycleChoice) => void
  onNameChange: (name: string) => void
  onRangeChange: (range: { start: string; end: string }) => void
}) {
  const t = useTranslations('reviews.new')
  return pending ? (
    <div className="grid gap-2 sm:grid-cols-2">
      <Skeleton className="h-[72px] rounded-xl" />
      <Skeleton className="h-[72px] rounded-xl" />
    </div>
  ) : (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label={t('cycle')} className="grid gap-2 sm:grid-cols-2">
        {cycles.map((c) => {
          const on = chosen?.kind === 'existing' && chosen.id === c.id
          const closed = c.status === 'closed'
          const period = periodText(monthOf(c.startsOn), monthOf(c.endsOn))
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={closed}
              onClick={() => onChoose({ kind: 'existing', id: c.id })}
              className={cn(
                'group flex flex-col items-start gap-1 overflow-hidden rounded-xl border p-3.5 text-left transition-all duration-300',
                on
                  ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                  : 'bg-background hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-card',
                closed && 'cursor-not-allowed opacity-50 hover:translate-y-0 hover:shadow-none',
              )}
            >
              <span className="flex w-full items-center justify-between gap-2">
                <span className="truncate text-sm font-black text-foreground">{c.label ?? c.name}</span>
                {on ? (
                  <span className="grid size-5 place-items-center rounded-full bg-primary text-white animate-in zoom-in-50">
                    <Check aria-hidden className="size-3" strokeWidth={3} />
                  </span>
                ) : closed ? (
                  <span className="text-[11px] font-bold text-muted">{t('closed')}</span>
                ) : null}
              </span>
              <span className="font-mono text-xs text-muted tabular-nums">{period || t('noPeriod')}</span>
            </button>
          )
        })}
        <button
          type="button"
          role="radio"
          aria-checked={chosen?.kind === 'new'}
          onClick={() => onChoose({ kind: 'new' })}
          className={cn(
            'flex min-h-[72px] items-center justify-center gap-2 rounded-xl border-2 border-dashed p-3.5 text-sm font-black transition-all duration-300',
            chosen?.kind === 'new'
              ? 'border-primary bg-primary/5 text-brand'
              : 'text-muted hover:border-primary/50 hover:text-brand',
          )}
        >
          <Plus
            aria-hidden
            className={cn('size-4 transition-transform duration-300', chosen?.kind === 'new' && 'rotate-90')}
          />
          {t('newCycle')}
        </button>
      </div>
      {chosen?.kind === 'new' ? (
        <div className="grid gap-4 rounded-xl bg-background p-4 ring-1 ring-black/5 duration-300 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <SpringyInput
            label={t('cycleName')}
            placeholder={t('cycleNamePlaceholder')}
            value={name}
            maxLength={80}
            onChange={(event) => onNameChange(event.target.value)}
          />
          <MonthRangePicker
            label={t('period')}
            start={range.start}
            end={range.end}
            onChange={onRangeChange}
          />
        </div>
      ) : null}
    </div>
  )
}
