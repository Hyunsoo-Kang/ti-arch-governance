'use client'

import { cn } from '@/shared/lib/cn'

const GOLDEN = 137.508
const SLOTS = 30
/** 최근 산출물 칩 자리(궤도 밖 네 귀퉁이, 상자 안 %) */
const CHIP_SLOTS = [
  'top-[6%] left-0',
  'top-[18%] right-0',
  'bottom-[16%] left-[2%]',
  'bottom-[4%] right-[4%]',
] as const

/**
 * 조사 그래픽(plan 구조 결정): 에이전트가 살펴본 산출물이 궤도에 하나씩 떠오른다. 장식이며 같은 내용을 글로도 보인다.
 * `recent`를 주면 최근 살펴본 산출물 이름이 궤도 둘레에 칩으로 뜬다.
 */
export function ResearchOrbit({
  examined,
  active,
  recent,
  tone = 'var(--primary)',
  className,
}: {
  /** 궤도 중심·점 색 — 단계 색을 받는다(047) */
  tone?: string
  examined: number
  active: boolean
  recent?: readonly string[]
  className?: string
}) {
  const dots = Array.from({ length: Math.min(examined, SLOTS) }, (_, i) => {
    const angle = ((i * GOLDEN) % 360) * (Math.PI / 180)
    const radius = 34 + (i % 3) * 13
    // 서버와 브라우저의 삼각함수 끝자리가 달라 하이드레이션이 어긋나지 않게 반올림한다
    const at = (v: number) => Math.round(v * 100) / 100
    return { x: at(100 + radius * Math.cos(angle)), y: at(100 + radius * Math.sin(angle)), i }
  })
  const svg = (
    <svg
      aria-hidden
      viewBox="0 0 200 200"
      className={recent ? 'size-full' : cn('size-44 shrink-0', className)}
    >
      <defs>
        <radialGradient id="orbit-core" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={tone} stopOpacity="0.9" />
          <stop offset="100%" stopColor={tone} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="orbit-sweep" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <circle cx="100" cy="100" r="78" fill={tone} fillOpacity="0.04" />
      {[34, 47, 60, 78].map((r) => (
        <circle
          key={r}
          cx="100"
          cy="100"
          r={r}
          fill="none"
          stroke="var(--border)"
          strokeDasharray={r === 78 ? undefined : '2 5'}
        />
      ))}
      {active ? (
        // 레이더처럼 도는 훑기 부채꼴. 회전 중심은 그림 상자 기준(fill-box면 점이 궤도 밖으로 튄다)
        <g
          className="animate-[spin_4s_linear_infinite] motion-reduce:hidden"
          style={{ transformBox: 'view-box', transformOrigin: '100px 100px' }}
        >
          <path d="M100 100 L178 100 A78 78 0 0 0 155.2 44.8 Z" fill="url(#orbit-sweep)" />
        </g>
      ) : null}
      <g
        className={cn('motion-reduce:animate-none', active ? 'animate-[spin_24s_linear_infinite]' : '')}
        style={{ transformBox: 'view-box', transformOrigin: '100px 100px' }}
      >
        {dots.map((d) => (
          <circle
            key={d.i}
            cx={d.x}
            cy={d.y}
            r={3.4}
            fill={d.i % 4 === 0 ? 'var(--st-accepted)' : tone}
            className="m-check-pop"
            style={{ transformBox: 'view-box', transformOrigin: `${d.x}px ${d.y}px` }}
          />
        ))}
      </g>
      <circle
        cx="100"
        cy="100"
        r="22"
        fill="url(#orbit-core)"
        className={cn(active ? 'animate-pulse motion-reduce:animate-none' : '')}
      />
      <circle cx="100" cy="100" r="7" fill={tone} />
    </svg>
  )
  if (!recent) return svg
  const start = Math.max(0, recent.length - CHIP_SLOTS.length)
  return (
    <div className={cn('relative aspect-square w-full', className)}>
      {svg}
      {recent.slice(start).map((ref, k) => (
        // 새 칩은 가장 오래된 칩의 자리를 이어받고 나머지는 제자리에 있다
        <span
          key={`${start + k}-${ref}`}
          aria-hidden
          className={cn(
            'm-ping-in absolute max-w-[58%] truncate rounded-full bg-background px-2 py-0.5 font-mono text-[10px] font-bold text-foreground shadow-card',
            CHIP_SLOTS[(start + k) % CHIP_SLOTS.length],
          )}
        >
          <span className="mr-1 inline-block size-1.5 rounded-full bg-st-accepted align-middle" />
          {ref}
        </span>
      ))}
    </div>
  )
}
