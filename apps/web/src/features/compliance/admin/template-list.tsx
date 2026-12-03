'use client'

import type { Schemas } from '@tig/api-client'
import { AlertTriangle, Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { NEW_TEMPLATE } from './panel-styles'
import { EmptyState } from '@/shared/ui/empty-state'

export function TemplateList({
  list,
  selectedId,
  onSelect,
}: {
  list: Schemas['TemplateDto'][]
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const t = useTranslations('compliance.admin')
  return (
    <nav aria-label={t('list')} className="flex flex-col gap-2 lg:sticky lg:top-20 lg:self-start">
      <button
        type="button"
        aria-current={selectedId === NEW_TEMPLATE ? 'true' : undefined}
        onClick={() => onSelect(NEW_TEMPLATE)}
        className={cn(
          'flex items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed p-3 text-sm font-black transition-colors',
          selectedId === NEW_TEMPLATE
            ? 'border-primary text-brand'
            : 'text-muted hover:border-primary/50 hover:text-brand',
        )}
      >
        <Plus aria-hidden className="size-4" />
        {t('new')}
      </button>
      {list.length === 0 ? <EmptyState compact title={t('empty')} /> : null}
      <ol className="relative flex flex-col gap-1.5">
        <span aria-hidden className="absolute top-4 bottom-4 left-[19px] w-0.5 bg-surface-2" />
        {list.map((tpl, i) => {
          const on = tpl.id === selectedId
          return (
            <li
              key={tpl.id}
              className="relative animate-in fade-in slide-in-from-left-2"
              style={{ animationDelay: `${i * 50}ms`, animationFillMode: 'both' }}
            >
              <button
                type="button"
                aria-current={on ? 'true' : undefined}
                onClick={() => onSelect(tpl.id)}
                className={cn(
                  'flex w-full items-start gap-3 rounded-2xl p-2 text-left transition-all duration-300 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                  on ? 'bg-surface shadow-card' : 'hover:bg-surface/60',
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    'relative z-10 mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border-2 transition-all duration-300',
                    on ? 'scale-110 border-primary bg-primary' : 'border-surface-2 bg-background',
                    !tpl.active && 'border-dashed',
                  )}
                >
                  {on ? <span className="size-2 rounded-full bg-white" /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      'block truncate text-sm font-black',
                      on ? 'text-brand' : 'text-foreground',
                      !tpl.active && 'text-muted line-through decoration-1',
                    )}
                  >
                    {tpl.name}
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-muted">
                    <span className="font-mono">{t('version', { n: tpl.version.versionNo })}</span>
                    <span>{t('itemsCount', { n: tpl.version.items.length })}</span>
                    <span>{t('stagesCount', { n: tpl.approvalLine.stages.length })}</span>
                    {!tpl.active ? <span className="font-bold">{t('inactive')}</span> : null}
                  </span>
                  {tpl.groundChanged ? (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-st-needs/14 px-2 py-0.5 text-[11px] font-bold text-st-needs">
                      <AlertTriangle aria-hidden className="size-3" />
                      {t('groundChanged')}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
