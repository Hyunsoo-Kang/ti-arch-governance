import type { LucideIcon } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'

/** 기록형 상세(ADR·기준선) 공통 조각. 색 띠 대신 바탕 틴트·아이콘·글자로 구분한다 */

/** 차례로 드러나는 입장(가림막 방식이라 대비 검사에 걸리지 않는다. 동작 줄이기면 멈춘다) */
export const stagger = (i: number): CSSProperties => ({ ['--d' as string]: `${40 + i * 60}ms` })

export const VERSION_DOT: Record<string, string> = {
  draft: 'bg-st-draft',
  in_review: 'bg-st-review',
  approved: 'bg-st-accepted',
  rejected: 'bg-st-rejected',
  superseded: 'bg-st-superseded',
  deprecated: 'bg-st-deprecated',
}

const AREA_TONE: Record<string, string> = {
  AA: 'bg-area-aa/12 text-area-aa',
  TA: 'bg-area-ta/12 text-area-ta',
  DA: 'bg-area-da/12 text-area-da',
}

export function AreaTag({ area }: { area: string }) {
  return (
    <span
      className={cn(
        'rounded-md px-1.5 py-0.5 font-mono text-xs font-black',
        AREA_TONE[area] ?? 'bg-surface-2',
      )}
    >
      {area}
    </span>
  )
}

export function SectionHead({
  id,
  icon: Icon,
  title,
  meta,
}: {
  id: string
  icon: LucideIcon
  title: string
  meta?: ReactNode
}) {
  return (
    <div className="flex items-baseline gap-2">
      <h2 id={id} className="flex items-center gap-2 text-base font-black text-brand">
        <Icon aria-hidden strokeWidth={2} className="size-4 shrink-0 self-center text-primary" />
        {title}
      </h2>
      {meta ? <span className="text-xs text-muted tabular-nums">{meta}</span> : null}
    </div>
  )
}

export type Fact = { key: string; label: string; value: ReactNode }

export function FactStrip({ rows }: { rows: Fact[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-2xl bg-surface px-4 py-3 text-sm sm:flex sm:flex-wrap sm:items-start sm:gap-y-2 sm:px-5">
      {rows.map((row) => (
        <div key={row.key} className="flex min-w-0 flex-col gap-1">
          <dt className="text-[11px] font-bold tracking-wide text-muted">{row.label}</dt>
          <dd className="min-w-0 font-medium break-keep">{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}
