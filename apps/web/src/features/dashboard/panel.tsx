import { ArrowRight, TriangleAlert } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { Skeleton } from '@/shared/ui/skeleton'
import { EmptyState } from '@/shared/ui/empty-state'

/**
 * 대시보드 패널 틀: 머리줄(고정폭 영문 표식 · 제목 · 보조 글 · 바로 가기)과 본문.
 * 카드 격자가 아니라 운영 콘솔처럼 가는 테두리·촘촘한 머리줄로 묶는다.
 */
export function Panel({
  id,
  code,
  title,
  lead,
  link,
  className,
  bodyClassName,
  children,
}: {
  id: string
  /** 머리줄 왼쪽 고정폭 표식(장식, 예: QUEUE) */
  code: string
  title: string
  lead?: string | undefined
  link?: { href: string; label: string } | undefined
  className?: string
  bodyClassName?: string
  children: ReactNode
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn('flex min-w-0 flex-col rounded-xl border bg-surface shadow-card', className)}
    >
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-3">
        <span
          aria-hidden
          className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.2em] text-muted"
        >
          {code}
        </span>
        <h2 id={id} className="text-sm font-black text-brand">
          {title}
        </h2>
        {lead ? <p className="hidden text-xs text-muted md:block">{lead}</p> : null}
        {link ? (
          <Link
            href={link.href}
            className="group ml-auto inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-bold text-link hover:bg-surface-2"
          >
            {link.label}
            <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        ) : null}
      </header>
      <div className={cn('min-h-0 flex-1 p-4', bodyClassName)}>{children}</div>
    </section>
  )
}

/** 위젯 하나가 불러오지 못했을 때(다른 위젯은 그대로) */
export function WidgetError({ message }: { message: string }) {
  return (
    <p className="flex items-center gap-2 rounded-lg border border-dashed px-4 py-5 text-xs text-muted">
      <TriangleAlert aria-hidden className="size-4 shrink-0 text-st-needs" />
      {message}
    </p>
  )
}

export function EmptyNote({ children }: { children: ReactNode }) {
  // 패널 몸통을 꽉 채운다 — 옆 패널과 높이가 같아도 빈 상자가 위에만 붙어 있지 않게
  return <EmptyState compact className="h-full rounded-lg border border-dashed" title={children} />
}

export function RowsSkeleton() {
  return (
    <ul aria-hidden className="grid gap-1.5">
      {Array.from({ length: 5 }, (_, i) => (
        <li key={i} className="flex items-center gap-3 rounded-lg bg-background px-3 py-3">
          <Skeleton className="size-2 rounded-full" />
          <span className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-2.5 w-[96px] opacity-60" />
            <Skeleton className={i % 2 ? 'h-3 w-[180px]' : 'h-3 w-[240px]'} />
          </span>
          <Skeleton className="h-5 w-[52px] rounded-md" />
        </li>
      ))}
    </ul>
  )
}
