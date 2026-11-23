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
