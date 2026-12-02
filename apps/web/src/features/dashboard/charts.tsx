import type { CSSProperties } from 'react'
import { cn } from '@/shared/lib/cn'

/**
 * 대시보드용 손으로 그린 작은 차트(외부 차트 라이브러리 없음).
 * 그림은 role="img"와 aria-label 한 줄로 읽히고, 색만으로 뜻을 전하지 않도록 숫자·범례가 곁에 있다.
 */

/** 꺾은선 + 옅은 면. 값 배열을 왼쪽(오래됨) → 오른쪽(최근)으로 그린다 */
export function Sparkline({
  values,
  label,
  className,
  delay = 0,
}: {
  values: readonly number[]
  label: string
  className?: string
  delay?: number
}) {
  const w = 100
  const h = 28
  const max = Math.max(1, ...values)
  const step = values.length > 1 ? w / (values.length - 1) : w
  const points = values.map((v, i) => [i * step, h - 2 - (v / max) * (h - 6)] as const)
  const line = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ')
  const last = points.at(-1)
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className={cn('h-7 w-full overflow-visible', className)}
    >
      <path d={`${line} L${w} ${h} L0 ${h} Z`} className="fill-current opacity-10" />
      <path
        d={line}
        pathLength={1}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        className="m-draw"
        style={{ '--d': `${delay}ms` } as CSSProperties}
      />
      {last ? (
        <circle
          cx={last[0]}
          cy={last[1]}
          r={2.2}
          className="fill-current"
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
    </svg>
  )
}

export interface Segment {
  key: string
  value: number
  /** 배경 색 클래스(예: bg-st-accepted) */
  fill: string
  label: string
}

/** 가로 누적 막대. 값이 0인 칸은 그리지 않는다 */
export function StackedBar({
  segments,
  label,
  className,
  delay = 0,
}: {
  segments: readonly Segment[]
  label: string
  className?: string
  delay?: number
}) {
  const total = segments.reduce((n, s) => n + s.value, 0)
  return (
    <div
      role="img"
      aria-label={label}
      className={cn('flex h-2.5 w-full overflow-hidden rounded-full bg-surface-2', className)}
    >
      {total > 0 ? (
        <span className="m-grow-x flex size-full gap-px" style={{ '--d': `${delay}ms` } as CSSProperties}>
          {segments
            .filter((s) => s.value > 0)
            .map((s) => (
              <span
                key={s.key}
                className={cn('h-full first:rounded-l-full last:rounded-r-full', s.fill)}
                style={{ width: `${(s.value / total) * 100}%` }}
              />
            ))}
        </span>
      ) : null}
    </div>
  )
}

/** 세로 막대 몇 개(영역별 대기 건수 등). 이름은 범례·aria-label로 */
export function MiniBars({
  values,
  label,
  className,
  delay = 0,
  showKeys = false,
}: {
  values: readonly { key: string; value: number; fill: string }[]
  label: string
  className?: string
  delay?: number
  /** 막대 아래 짧은 이름(코드)을 함께 적는다(장식, 읽기는 label) */
  showKeys?: boolean
}) {
  const max = Math.max(1, ...values.map((v) => v.value))
  return (
    <div role="img" aria-label={label} className={cn('flex flex-col gap-0.5', className)}>
      <span className="flex h-6 items-end gap-1">
        {values.map((v, i) => (
          <span key={v.key} className="flex h-full flex-1 items-end rounded-sm bg-surface-2">
            <span
              className={cn('m-grow-y block w-full rounded-sm', v.fill)}
              style={
                {
                  height: `${Math.max(v.value > 0 ? 12 : 0, (v.value / max) * 100)}%`,
                  '--d': `${delay + i * 60}ms`,
                } as CSSProperties
              }
            />
          </span>
        ))}
      </span>
      {showKeys ? (
        <span aria-hidden className="flex gap-1 font-mono text-[9px] font-bold text-muted">
          {values.map((v) => (
            <span key={v.key} className="flex-1 text-center">
              {v.key}
            </span>
          ))}
        </span>
      ) : null}
    </div>
  )
}

/** 0~1 비율 막대(계기) */
export function Meter({ ratio, fill, className }: { ratio: number; fill: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('block h-1.5 w-full overflow-hidden rounded-full bg-surface-2', className)}
    >
      <span
        className={cn('m-grow-x block h-full rounded-full', fill)}
        style={{ width: `${Math.max(0, Math.min(1, ratio)) * 100}%` }}
      />
    </span>
  )
}
