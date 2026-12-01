'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { pageWindow } from '@/shared/lib/page-window'

const cell =
  'grid h-9 min-w-9 place-items-center rounded-full px-1.5 text-sm font-bold tabular-nums transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none'

export function Pagination({
  page,
  pageCount,
  onChange,
}: {
  page: number
  pageCount: number
  onChange: (page: number) => void
}) {
  const t = useTranslations('pagination')
  if (pageCount <= 1) return null
  return (
    <nav aria-label={t('label')} className="flex items-center gap-1">
      <button
        type="button"
        aria-label={t('prev')}
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className={cn(
          cell,
          'text-muted hover:bg-surface-2 disabled:opacity-30 disabled:hover:bg-transparent',
        )}
      >
        <ChevronLeft aria-hidden className="size-4" />
      </button>
      {pageWindow(page, pageCount).map((item, i) =>
        item === 'gap' ? (
          <span key={`gap-${i}`} aria-hidden className="w-6 text-center text-muted">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            aria-label={t('page', { page: item })}
            aria-current={item === page ? 'page' : undefined}
            onClick={() => onChange(item)}
            className={cn(
              cell,
              item === page ? 'bg-action text-white' : 'text-muted hover:bg-surface-2 hover:text-foreground',
            )}
          >
            {item}
          </button>
        ),
      )}
      <button
        type="button"
        aria-label={t('next')}
        disabled={page >= pageCount}
        onClick={() => onChange(page + 1)}
        className={cn(
          cell,
          'text-muted hover:bg-surface-2 disabled:opacity-30 disabled:hover:bg-transparent',
        )}
      >
        <ChevronRight aria-hidden className="size-4" />
      </button>
    </nav>
  )
}
