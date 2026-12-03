'use client'

import { ShieldCheck, ShieldOff } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { ToggleSwitch } from '@/shared/ui/motion/toggle-switch'
import type { Settings } from './settings-options'

type Division = Settings['divisions'][number]

export function TransferTable({
  divisions,
  onToggle,
}: {
  divisions: Division[]
  onToggle: (code: Division['code'], next: boolean) => void
}) {
  const t = useTranslations('advisor.settings')
  const allowed = divisions.filter((d) => d.externalTransfer).length
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-bold text-foreground tabular-nums">
          {t('transferSummary', { on: allowed, total: divisions.length })}
        </span>
        <span aria-hidden className="flex flex-1 gap-1">
          {divisions.map((d) => (
            <span
              key={d.code}
              className={cn(
                'h-1.5 min-w-4 flex-1 rounded-full transition-colors duration-500',
                d.externalTransfer ? 'bg-st-accepted' : 'bg-surface-2',
              )}
            />
          ))}
        </span>
      </div>
      <table className="w-full border-separate border-spacing-y-1.5 text-sm">
        <thead className="sr-only sm:not-sr-only">
          <tr className="text-left text-[11px] font-bold text-muted">
            <th scope="col" className="px-3 pb-0.5 font-bold">
              {t('transferColumns.division')}
            </th>
            <th scope="col" className="px-3 pb-0.5 font-bold">
              {t('transferColumns.state')}
            </th>
            <th scope="col" className="px-3 pb-0.5 text-right font-bold">
              {t('transferColumns.toggle')}
            </th>
          </tr>
        </thead>
        <tbody>
          {divisions.map((d) => {
            const on = d.externalTransfer
            const cell = cn(
              'py-2.5 transition-colors duration-500',
              on
                ? 'bg-st-accepted/8'
                : 'bg-background bg-[repeating-linear-gradient(135deg,var(--surface-2)_0_6px,transparent_6px_12px)] bg-fixed',
            )
            return (
              <tr key={d.code}>
                <th scope="row" className={cn(cell, 'rounded-l-xl pl-3 text-left font-normal')}>
                  <span className="flex items-center gap-2.5">
                    <span className="rounded-md bg-background px-1.5 py-0.5 font-mono text-[11px] font-bold text-muted ring-1 ring-border">
                      {d.code}
                    </span>
                    <span className="font-bold text-foreground">{d.name}</span>
                  </span>
                </th>
                <td className={cn(cell, 'px-3')}>
                  <span
                    key={String(on)}
                    className={cn('m-word text-xs font-bold', on ? 'text-st-accepted' : 'text-muted')}
                  >
                    <span className="flex items-center gap-1.5">
                      {on ? (
                        <ShieldCheck aria-hidden className="size-4 shrink-0" />
                      ) : (
                        <ShieldOff aria-hidden className="size-4 shrink-0" />
                      )}
                      <span>
                        {on ? t('allowed') : t('blocked')}
                        <span className="hidden font-normal text-muted md:inline">
                          {' · '}
                          {on ? t('allowedHint') : t('blockedHint')}
                        </span>
                      </span>
                    </span>
                  </span>
                </td>
                <td className={cn(cell, 'rounded-r-xl pr-3 text-right')}>
                  <ToggleSwitch
                    label={t('transferOf', { name: d.name })}
                    checked={on}
                    onCheckedChange={(next) => onToggle(d.code, next)}
                  />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
