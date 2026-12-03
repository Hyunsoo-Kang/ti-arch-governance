'use client'

import type { Schemas } from '@tig/api-client'
import { ClipboardCheck, Route, Users } from 'lucide-react'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'

export type GateOption = Pick<
  Schemas['GateDto'],
  'id' | 'name' | 'description' | 'skippable' | 'checklistVersionNo' | 'approvalLineVersionNo'
>

const BARCODE_BARS = 56

export function Ticket({
  system,
  cycle,
  period,
  gate,
  ready,
  children,
}: {
  system: string | null
  cycle: string | null
  period: string
  gate: GateOption | null
  ready: boolean
  children: ReactNode
}) {
  const t = useTranslations('reviews.new.ticket')
  const Value = ({ value, placeholder }: { value: string | null; placeholder: string }) => (
    <span
      key={value ?? ''}
      className={cn(
        'block truncate duration-300 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1',
        value ? 'text-foreground' : 'text-muted/60',
      )}
    >
      {value || placeholder}
    </span>
  )
  return (
    <div className="overflow-hidden rounded-3xl bg-surface shadow-card ring-1 ring-black/5">
      <div className="relative overflow-hidden bg-[linear-gradient(135deg,#071447_0%,#13308f_55%,#2f6fe4_100%)] px-6 pt-5 pb-6 text-white">
        <span
          aria-hidden
          className="pointer-events-none absolute -top-10 -right-10 size-40 rounded-full bg-white/10 blur-2xl"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-25 [mask-image:linear-gradient(to_left,black,transparent_70%)] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:14px_14px]"
        />
        <div className="flex items-center justify-between text-[11px] font-black tracking-[0.25em] text-white/70">
          <span>{t('eyebrow')}</span>
          <span className="font-mono tracking-normal">{t('code')}</span>
        </div>
        <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-widest text-white/60">{t('from')}</p>
            <p key={system ?? ''} className="truncate text-lg font-black animate-in fade-in">
              {system ?? '———'}
            </p>
          </div>
          <div aria-hidden className="relative flex w-20 items-center">
            <span className="h-px w-full border-t border-dashed border-white/50" />
            <span
              className={cn(
                'absolute grid size-7 place-items-center rounded-full bg-white text-brand shadow transition-all duration-700 ease-out',
                gate ? 'left-[calc(100%-1.75rem)]' : system ? 'left-[calc(50%-0.875rem)]' : 'left-0',
              )}
            >
              <Route className="size-3.5" />
            </span>
          </div>
          <div className="min-w-0 text-right">
            <p className="text-[10px] font-bold tracking-widest text-white/60">{t('to')}</p>
            <p key={gate?.id ?? ''} className="truncate text-lg font-black animate-in fade-in">
              {gate?.name ?? '———'}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-4 px-6 py-5 text-sm font-bold">
        <div className="col-span-2 min-w-0">
          <p className="text-[10px] font-bold tracking-widest text-muted">{t('cycle')}</p>
          <Value value={cycle} placeholder={t('pending')} />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-bold tracking-widest text-muted">{t('period')}</p>
          <span className="font-mono tabular-nums">
            <Value value={period} placeholder="—" />
          </span>
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-bold tracking-widest text-muted">{t('templates')}</p>
          <span className="flex items-center gap-2 font-mono text-xs tabular-nums">
            <span className="inline-flex items-center gap-1">
              <ClipboardCheck aria-hidden className="size-3.5 text-muted" />
              {gate?.checklistVersionNo ? `v${gate.checklistVersionNo}` : '—'}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users aria-hidden className="size-3.5 text-muted" />
              {gate?.approvalLineVersionNo ? `v${gate.approvalLineVersionNo}` : '—'}
            </span>
          </span>
        </div>
      </div>

      <div aria-hidden className="relative h-6">
        <span className="absolute top-1/2 -left-3 size-6 -translate-y-1/2 rounded-full bg-background" />
        <span className="absolute top-1/2 -right-3 size-6 -translate-y-1/2 rounded-full bg-background" />
        <span className="absolute top-1/2 right-5 left-5 border-t-2 border-dashed border-surface-2" />
      </div>

      <div className="flex flex-col gap-3 px-6 pt-2 pb-6">
        <div aria-hidden className="flex h-8 items-end justify-between opacity-70">
          {Array.from({ length: BARCODE_BARS }, (_, i) => (
            <span
              key={i}
              className={cn('bg-foreground transition-all duration-500', ready ? 'opacity-90' : 'opacity-15')}
              style={{
                width: i % 3 === 0 ? 3 : 1.5,
                height: `${55 + ((i * 37) % 45)}%`,
                transitionDelay: `${i * 12}ms`,
              }}
            />
          ))}
        </div>
        {children}
      </div>
    </div>
  )
}
