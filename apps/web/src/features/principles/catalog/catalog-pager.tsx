'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import type { CatalogEntry } from './catalog-model'

const navButton =
  'group flex min-w-0 flex-1 items-center gap-2 rounded-xl px-3 py-1.5 transition-colors hover:bg-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none disabled:pointer-events-none disabled:opacity-35'

export function CatalogPager({
  prev,
  next,
  index,
  total,
  fill,
  onStep,
}: {
  prev: CatalogEntry | undefined
  next: CatalogEntry | undefined
  index: number
  total: number
  fill: string
  onStep: (delta: 1 | -1) => void
}) {
  const t = useTranslations('principles.catalog')
  return (
    <div className="flex items-center gap-2 border-t px-2 py-2 sm:px-3">
      <button
        type="button"
        disabled={!prev}
        onClick={() => onStep(-1)}
        className={cn(navButton, 'justify-start text-left')}
      >
        <ChevronLeft
          aria-hidden
          className="size-4 shrink-0 text-muted transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none"
        />
        <span className="min-w-0">
          <span className="block text-[11px] text-muted">{t('prevOf')}</span>
          {/* 이름은 목차 단추와 접근 이름이 겹치지 않게 낭독에서 뺀다 */}
          <span aria-hidden className="hidden truncate text-[13px] font-semibold text-foreground sm:block">
            {prev?.name ?? ''}
          </span>
        </span>
      </button>
      <div className="flex shrink-0 flex-col items-center gap-1 px-2">
        <span className="font-mono text-xs text-muted tabular-nums">
          {t('position', { current: index + 1, total })}
        </span>
        <span aria-hidden className="h-1 w-16 overflow-hidden rounded-full bg-surface-2">
          <span
            className={cn(
              'block h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none',
              fill,
            )}
            style={{ width: `${((index + 1) / total) * 100}%` }}
          />
        </span>
      </div>
      <button
        type="button"
        disabled={!next}
        onClick={() => onStep(1)}
        className={cn(navButton, 'justify-end text-right')}
      >
        <span className="min-w-0">
          <span className="block text-[11px] text-muted">{t('nextOf')}</span>
          <span aria-hidden className="hidden truncate text-[13px] font-semibold text-foreground sm:block">
            {next?.name ?? ''}
          </span>
        </span>
        <ChevronRight
          aria-hidden
          className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
        />
      </button>
    </div>
  )
}
