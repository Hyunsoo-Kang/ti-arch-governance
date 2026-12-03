'use client'

import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { Alert } from '@/shared/ui/field'
import type { GateOption } from './ticket'

export function GateTrack({
  gates,
  gateId,
  onPick,
}: {
  gates: GateOption[]
  gateId: string | null
  onPick: (gateId: string) => void
}) {
  const t = useTranslations('reviews.new')
  const gateIndex = gates.findIndex((g) => g.id === gateId)
  if (gates.length === 0) return <Alert tone="info">{t('noGates')}</Alert>
  return (
    <div role="radiogroup" aria-label={t('gate')} className="relative pt-1 pb-2">
      <span
        aria-hidden
        className="absolute top-[21px] right-[8%] left-[8%] h-1 overflow-hidden rounded-full bg-surface-2"
      >
        <span
          className="block h-full origin-left bg-primary transition-transform duration-700 ease-out motion-reduce:transition-none"
          style={{
            transform: `scaleX(${gateIndex <= 0 || gates.length < 2 ? 0 : gateIndex / (gates.length - 1)})`,
          }}
        />
      </span>
      <ol
        className="relative grid"
        style={{ gridTemplateColumns: `repeat(${gates.length}, minmax(0, 1fr))` }}
      >
        {gates.map((g, index) => {
          const on = gateId === g.id
          const passed = gateIndex > index
          return (
            <li key={g.id} className="flex justify-center">
              <button
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onPick(g.id)}
                className="group flex w-full flex-col items-center gap-2 rounded-xl px-1 pb-2 text-center focus-visible:outline-none"
              >
                <span
                  className={cn(
                    'relative grid size-11 place-items-center rounded-full border-4 border-surface text-sm font-black transition-all duration-500',
                    on
                      ? 'scale-110 bg-primary text-white shadow-card'
                      : passed
                        ? 'bg-primary/80 text-white'
                        : 'bg-background text-muted ring-1 ring-surface-2 group-hover:ring-primary/60',
                    'group-focus-visible:ring-2 group-focus-visible:ring-primary',
                  )}
                >
                  {on ? (
                    <span className="absolute inset-0 rounded-full bg-primary/40 motion-safe:animate-ping" />
                  ) : null}
                  <span className="relative">{index + 1}</span>
                </span>
                <span
                  className={cn(
                    'text-sm font-black transition-colors',
                    on ? 'text-brand' : 'text-foreground',
                  )}
                >
                  {g.name}
                </span>
                {g.description ? (
                  <span className="line-clamp-2 max-w-40 text-[11px] leading-snug text-muted">
                    {g.description}
                  </span>
                ) : null}
                {g.skippable ? (
                  <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-bold text-muted">
                    {t('skippable')}
                  </span>
                ) : null}
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
