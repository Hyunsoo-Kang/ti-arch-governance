'use client'

import { CircleCheck, FilterX, Inbox, SearchX, TriangleAlert, type LucideIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useId, useRef, type ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { Button } from './button'
import { EMPTY_ART, type EmptyVariant } from './empty-illustrations'
import { MELT_THRESHOLD, useMeltIn } from './motion/melt'

export type { EmptyVariant }

const COMPACT_ICON: Record<EmptyVariant, LucideIcon> = {
  filtered: SearchX,
  empty: Inbox,
  done: CircleCheck,
  error: TriangleAlert,
}

export interface EmptyStateProps {
  variant?: EmptyVariant
  title: ReactNode
  hint?: ReactNode
  action?: ReactNode
  /** 촘촘한 곁 패널용: 작은 아이콘과 한 줄 글자 */
  compact?: boolean
  /** 넓은 시각 영역(레이더 등)에서 그림을 크게 */
  size?: 'md' | 'lg'
  /** 표 본문처럼 채워야 할 높이(px) */
  minHeight?: number
  className?: string
}

export function EmptyState({
  variant = 'empty',
  title,
  hint,
  action,
  compact = false,
  size = 'md',
  minHeight,
  className,
}: EmptyStateProps) {
  const art = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLParagraphElement>(null)
  const lead = useRef<HTMLParagraphElement>(null)
  const act = useRef<HTMLDivElement>(null)
  const melting = useMeltIn([art, head, lead, act])
  const filterId = `melt${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const Art = EMPTY_ART[variant]
  const Icon = COMPACT_ICON[variant]

  return (
    <div
      data-empty-state={variant}
      className={cn(
        'flex flex-col items-center justify-center text-center',
        compact ? 'gap-1.5 px-4 py-5' : 'min-h-[220px] flex-1 gap-3 px-6 py-8',
        compact ? null : size === 'lg' && 'min-h-[380px] gap-4',
        className,
      )}
      style={{ minHeight, filter: melting ? `url(#${filterId})` : undefined }}
    >
      <svg aria-hidden focusable="false" className="absolute size-0">
        <filter id={filterId}>
          <feColorMatrix type="matrix" values={MELT_THRESHOLD} />
        </filter>
      </svg>
      <div ref={art} className="text-muted">
        {compact ? (
          <Icon aria-hidden className={cn('size-5', variant === 'error' ? 'text-st-needs' : 'text-muted')} />
        ) : (
          <Art className={size === 'lg' ? 'h-36 w-[180px]' : 'h-24 w-[120px]'} />
        )}
      </div>
      <p
        ref={head}
        className={cn(
          compact ? 'text-xs text-muted' : 'font-bold text-foreground',
          !compact && (size === 'lg' ? 'text-lg' : 'text-[15px]'),
        )}
      >
        {title}
      </p>
      <p
        ref={lead}
        className={cn(
          'text-muted',
          size === 'lg' ? 'max-w-md' : 'max-w-sm',
          compact ? 'text-[11px]' : 'text-[13px]',
          !hint && 'hidden',
        )}
      >
        {hint}
      </p>
      <div ref={act} className={cn(compact ? 'mt-1' : 'mt-2', !action && 'hidden')}>
        {action}
      </div>
    </div>
  )
}

/** 표 본문 안에서 열 전체를 가로질러 가운데에 둔다 */
export function EmptyRow({ colSpan, ...props }: EmptyStateProps & { colSpan: number }) {
  return (
    <tr>
      <td colSpan={colSpan} className="p-0">
        <EmptyState {...props} />
      </td>
    </tr>
  )
}

export function ClearFiltersButton({ onClick, label }: { onClick: () => void; label?: string }) {
  const t = useTranslations('emptyState')
  return (
    <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={onClick}>
      <FilterX aria-hidden className="size-4" />
      {label ?? t('clearFilters')}
    </Button>
  )
}
