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
 * 스켈레톤 칸의 모양. 실제 글자·배지 크기에 맞춘 고정 폭이라 데이터가 들어와도 자리가 거의 그대로다.
 * - code: ID(고정폭 글꼴) · name: 이름 한 줄 · title: 이름 + 보조 줄 · text: 짧은 값
 * - badge: 상태 배지 · pill: 역할 같은 넓은 배지 · num / date: 오른쪽 정렬 값
 * - avatar: 원 + 이름·이메일 두 줄 · icon: 열기 화살표
 * `widths`로 행마다 돌아가며 쓸 폭을 바꿀 수 있다(예: 소속처럼 긴 값).
 */
export type SkeletonCell =
  'code' | 'name' | 'title' | 'text' | 'badge' | 'pill' | 'num' | 'date' | 'avatar' | 'icon'
export type SkeletonColumn =
  SkeletonCell | { kind: SkeletonCell; className?: string; widths?: readonly string[] }

const NAME = ['w-[132px]', 'w-[112px]', 'w-[148px]', 'w-[120px]', 'w-[140px]', 'w-[104px]']
const SUB = ['w-[176px]', 'w-[160px]', 'w-[188px]', 'w-[168px]']
const TEXT = ['w-[52px]', 'w-[36px]', 'w-[52px]', 'w-[36px]']

function cellOf(kind: SkeletonCell, r: number, widths?: readonly string[]) {
  const pick = (list: readonly string[]) => list[r % list.length]
  switch (kind) {
    case 'code':
      return <Skeleton className="h-3 w-[80px]" />
    case 'name':
      return <Skeleton className={cn('h-3', pick(widths ?? NAME))} />
    case 'title':
      return (
        <>
          <Skeleton className={cn('h-3', pick(widths ?? NAME))} />
          <Skeleton className={cn('mt-2 h-2.5 opacity-60', pick(SUB))} />
        </>
      )
    case 'badge':
      return <Skeleton className={cn('h-[22px]', pick(widths ?? ['w-[58px]', 'w-[70px]']))} />
    case 'pill':
      return <Skeleton className={cn('h-[26px]', pick(widths ?? ['w-[134px]', 'w-[120px]', 'w-[146px]']))} />
    case 'num':
      return <Skeleton className="ml-auto h-3 w-6" />
    case 'date':
      return <Skeleton className="ml-auto h-3 w-[44px]" />
    case 'avatar':
      return (
        <span className="flex items-center gap-3">
          <Skeleton className="size-9 shrink-0" />
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Skeleton className={cn('h-3', pick(widths ?? NAME))} />
            <Skeleton className={cn('h-2.5 opacity-60', pick(SUB))} />
          </span>
        </span>
      )
    case 'icon':
      return <Skeleton className="mx-auto size-3.5" />
    default:
      return <Skeleton className={cn('h-3', pick(widths ?? TEXT))} />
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
  const cols = columns.map((col) =>
    typeof col === 'string' ? { kind: col, className: undefined, widths: undefined } : col,
  )
  return (
    <>
      {Array.from({ length: rows }, (_, r) => (
        <tr key={r} aria-hidden className={cn('h-14', rowClassName)} style={rowStyle}>
          {cols.map((col, c) => (
            <td key={c} className={cn('px-4 py-2 align-middle', col.className)}>
              {cellOf(col.kind, r, col.widths)}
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
