import { cn } from '@/shared/lib/cn'

/** 스켈레톤 막대. 화면 읽기 프로그램에는 숨기고, 감싸는 쪽이 상태 문구를 낸다 */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn('block animate-pulse rounded-full bg-surface-2', className)} />
}

/** 화면 읽기 프로그램용 "불러오는 중" 알림(보이지 않음) */
export function LoadingStatus({ label = '불러오는 중' }: { label?: string }) {
  return (
    <span role="status" className="sr-only">
      {label}
    </span>
  )
}

/** 칸마다 다른 폭으로 그려 실제 표처럼 보이게 한다(행마다 조금씩 다르게) */
const WIDTHS = ['w-[72%]', 'w-[88%]', 'w-[56%]', 'w-[64%]', 'w-[80%]', 'w-[48%]']

/**
 * 표 본문 스켈레톤 행(tbody 안에 둔다). 칸 수와 행 수를 실제 표와 맞춰 머리글 정렬이 유지된다.
 * `columns`에 각 칸의 클래스(숨김 처리 등)를 주면 실제 칸과 같은 반응형 규칙을 따른다.
 */
export function SkeletonRows({
  rows,
  columns,
  rowClassName,
  rowStyle,
}: {
  rows: number
  columns: readonly string[]
  rowClassName?: string
  rowStyle?: React.CSSProperties | undefined
}) {
  return (
    <>
      {Array.from({ length: rows }, (_, r) => (
        <tr key={r} aria-hidden className={cn('h-14', rowClassName)} style={rowStyle}>
          {columns.map((cell, c) => (
            <td key={c} className={cn('px-4 py-3', cell)}>
              <Skeleton className={cn('h-3', WIDTHS[(r + c * 2) % WIDTHS.length])} />
              {c === 1 ? (
                <Skeleton className={cn('mt-2 h-2.5', WIDTHS[(r + 3) % WIDTHS.length], 'opacity-60')} />
              ) : null}
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

/** 목록·카드 스켈레톤(전체 폭). 댓글·후보 목록처럼 표가 아닌 곳에 쓴다 */
export function SkeletonList({
  rows,
  className,
  itemClassName,
}: {
  rows: number
  className?: string
  itemClassName?: string
}) {
  return (
    <div className={cn('flex w-full flex-col gap-2', className)}>
      <LoadingStatus />
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          aria-hidden
          className={cn('flex w-full items-center gap-3 rounded-xl border bg-background p-4', itemClassName)}
        >
          <Skeleton className="size-8 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className={cn('h-3', WIDTHS[i % WIDTHS.length])} />
            <Skeleton className={cn('h-2.5 opacity-60', WIDTHS[(i + 2) % WIDTHS.length])} />
          </div>
        </div>
      ))}
    </div>
  )
}

/** 서버에서 그리는 화면을 옮겨 가는 동안 보일 페이지 스켈레톤(이미지 헤더 + 본문·사이드) */
export function PageSkeleton({ aside = true }: { aside?: boolean }) {
  return (
    <main className="flex w-full flex-col">
      <LoadingStatus />
      <div aria-hidden className="relative h-56 w-full overflow-hidden bg-navy/80">
        <div className="absolute inset-x-4 bottom-10 flex flex-col gap-3 sm:inset-x-6 lg:inset-x-8">
          <Skeleton className="h-3 w-40 bg-white/20" />
          <Skeleton className="h-8 w-[min(28rem,70%)] bg-white/25" />
          <Skeleton className="h-3 w-[min(36rem,85%)] bg-white/15" />
        </div>
      </div>
      <div
        aria-hidden
        className={cn(
          'grid w-full gap-8 px-4 pt-6 pb-16 sm:px-6 lg:px-8',
          aside && 'lg:grid-cols-[minmax(0,1fr)_340px]',
        )}
      >
        <div className="flex min-w-0 flex-col gap-6">
          <div className="flex gap-2">
            <Skeleton className="h-7 w-36" />
            <Skeleton className="h-7 w-20" />
          </div>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-[92%]" />
            <Skeleton className="h-3 w-[70%]" />
          </div>
          <div className="overflow-hidden rounded-xl border bg-background">
            <div className="h-11 border-b bg-surface" />
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="flex h-14 items-center gap-4 border-b px-4 last:border-b-0">
                <Skeleton className="h-3 w-10" />
                <Skeleton className={cn('h-3', WIDTHS[i % WIDTHS.length])} />
              </div>
            ))}
          </div>
        </div>
        {aside ? (
          <div className="flex flex-col gap-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex flex-col gap-3 rounded-2xl border bg-surface p-5">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </main>
  )
}
