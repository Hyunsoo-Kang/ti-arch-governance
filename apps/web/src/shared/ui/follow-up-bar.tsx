import type { CSSProperties } from 'react'
import { cn } from '@/shared/lib/cn'
import { type FollowUpCounts, segmentsOf, STATE_META } from '@/shared/lib/follow-up'

/**
 * 050 결정 진행 막대: 결정됨 → 리뷰 중 → 초안 → 열림을 한 줄로 쌓는다. 조각은 왼쪽부터 차례로 자란다.
 * 글로 읽는 값은 label(aria-label)로 — 색만으로 뜻을 전하지 않는다
 */
export function FollowUpBar({
  counts,
  label,
  className,
}: {
  counts: FollowUpCounts
  label: string
  className?: string
}) {
  const { segments } = segmentsOf(counts)
  return (
    <div
      role="img"
      aria-label={label}
      className={cn('flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-border/60', className)}
    >
      {segments.map((s, i) => (
        <span
          key={s.state}
          style={{ width: `${s.pct}%`, '--d': `${i * 90}ms` } as CSSProperties}
          className={cn(
            'm-grow-x h-full origin-left first:rounded-l-full last:rounded-r-full',
            STATE_META[s.state].bar,
          )}
        />
      ))}
    </div>
  )
}
