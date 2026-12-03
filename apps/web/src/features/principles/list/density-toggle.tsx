'use client'

import { Rows2, Rows4 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { SlidingMark } from '@/shared/ui/motion/sliding-mark'
import { DENSITIES, type Density } from './density'

const DENSITY_ICON = { comfortable: Rows2, compact: Rows4 } as const satisfies Record<Density, unknown>

export function DensityToggle({ value, onChange }: { value: Density; onChange: (next: Density) => void }) {
  const t = useTranslations('principles.list.density')
  return (
    <div
      role="radiogroup"
      aria-label={t('label')}
      className="relative ml-auto hidden items-center gap-0.5 rounded-full bg-surface p-0.5 sm:flex"
    >
      <SlidingMark
        selector='[aria-checked="true"]'
        watch={value}
        className="rounded-full bg-background shadow-sm"
      />
      {DENSITIES.map((d) => {
        const Icon = DENSITY_ICON[d]
        return (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={value === d}
            aria-label={t(d)}
            title={t(d)}
            onClick={() => onChange(d)}
            className={cn(
              'relative z-10 grid size-8 place-items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
              value === d ? 'text-foreground' : 'text-muted hover:text-foreground',
            )}
          >
            <Icon aria-hidden strokeWidth={1.75} className="size-4" />
          </button>
        )
      })}
    </div>
  )
}
