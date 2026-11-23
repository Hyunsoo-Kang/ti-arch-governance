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

/** 행마다 폭을 조금씩 달리해 실제 데이터처럼 보이게 한다 */
const WIDTHS = ['w-[72%]', 'w-[88%]', 'w-[56%]', 'w-[64%]', 'w-[80%]', 'w-[48%]']

/**
 * 스켈레톤 칸의 모양. 실제 칸 내용과 같은 모양을 골라 데이터가 들어올 때 자리가 흔들리지 않게 한다.
 * - code: 짧은 고정폭 ID · title: 제목 + 보조 줄 · text: 한 줄 · badge: 상태 알약
 * - num / date: 오른쪽 정렬 짧은 값 · avatar: 원 + 두 줄 · icon: 작은 점(열기 칸 등)
 */
export type SkeletonCell = 'code' | 'title' | 'text' | 'badge' | 'num' | 'date' | 'avatar' | 'icon'
export type SkeletonColumn = SkeletonCell | { kind: SkeletonCell; className?: string }

function cellOf(kind: SkeletonCell, r: number, c: number) {
  const w = WIDTHS[(r + c * 2) % WIDTHS.length]
  switch (kind) {
    case 'code':
      return <Skeleton className="h-3 w-20" />
    case 'title':
      return (
        <>
          <Skeleton className={cn('h-3.5', w)} />
          <Skeleton className={cn('mt-2 h-2.5 opacity-60', WIDTHS[(r + 3) % WIDTHS.length])} />
        </>
      )
    case 'badge':
      return <Skeleton className="h-5 w-16" />
    case 'num':
      return <Skeleton className="ml-auto h-3 w-8" />
    case 'date':
      return <Skeleton className="ml-auto h-3 w-14" />
    case 'avatar':
      return (
        <span className="flex items-center gap-3">
          <Skeleton className="size-9 shrink-0" />
          <span className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className={cn('h-3', w)} />
            <Skeleton className={cn('h-2.5 opacity-60', WIDTHS[(r + 3) % WIDTHS.length])} />
          </span>
        </span>
      )
    case 'icon':
      return <Skeleton className="mx-auto size-4" />
    default:
      return <Skeleton className={cn('h-3', w)} />
  }
}

/**
 * 표 본문 스켈레톤(tbody 안에 둔다). 표가 보여 줄 행 수만큼, 실제 행과 같은 높이로 줄마다 그린다.
 * `columns`는 실제 칸과 같은 순서·반응형 클래스(숨김 등)로 준다.
 */
export function SkeletonRows({
  rows,
  columns,
  rowClassName,
  rowStyle,
}: {
  rows: number
  columns: readonly SkeletonColumn[]
  rowClassName?: string
  rowStyle?: React.CSSProperties | undefined
}) {
  const cols = columns.map((col) => (typeof col === 'string' ? { kind: col } : col))
  return (
    <>
      {Array.from({ length: rows }, (_, r) => (
        <tr key={r} aria-hidden className={cn('h-14', rowClassName)} style={rowStyle}>
          {cols.map((col, c) => (
            <td key={c} className={cn('px-4 py-2 align-middle', col.className)}>
              {cellOf(col.kind, r, c)}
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
