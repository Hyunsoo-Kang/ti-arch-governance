'use client'

import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { ToggleSwitch } from '@/shared/ui/motion/toggle-switch'

export function SwitchRow({
  icon,
  label,
  hint,
  checked,
  onChange,
}: {
  icon: ReactNode
  label: string
  hint: string
  checked: boolean
  onChange: (next: boolean) => void
}) {
  const t = useTranslations('advisor.settings.status')
  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-xl px-4 py-3.5 ring-1 transition-colors duration-500 sm:items-center',
        checked ? 'bg-primary/6 ring-primary/25' : 'bg-background ring-border',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg transition-colors duration-500 sm:mt-0',
          checked ? 'bg-primary text-white' : 'bg-surface-2 text-muted',
        )}
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-foreground">{label}</span>
          <span
            key={String(checked)}
            className={cn(
              'm-word rounded-full px-1.5 py-px text-[10px] font-bold',
              checked ? 'bg-st-accepted/12 text-st-accepted' : 'bg-surface-2 text-muted',
            )}
          >
            {checked ? t('on') : t('off')}
          </span>
        </span>
        <span className="text-xs leading-relaxed text-muted">{hint}</span>
      </span>
      <ToggleSwitch label={label} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}
