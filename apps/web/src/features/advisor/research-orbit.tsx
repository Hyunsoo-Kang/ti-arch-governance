'use client'

import { cn } from '@/shared/lib/cn'

const GOLDEN = 137.508
const SLOTS = 30

/**
 * 조사 그래픽(plan 구조 결정): 에이전트가 살펴본 산출물이 궤도에 하나씩 떠오른다. 장식이며 같은 내용을 글로도 보인다.
 */
export function ResearchOrbit({ examined, active }: { examined: number; active: boolean }) {
  const dots = Array.from({ length: Math.min(examined, SLOTS) }, (_, i) => {
    const angle = ((i * GOLDEN) % 360) * (Math.PI / 180)
    const radius = 34 + (i % 3) * 13
    return { x: 100 + radius * Math.cos(angle), y: 100 + radius * Math.sin(angle), i }
  })
  return (
    <svg aria-hidden viewBox="0 0 200 200" className="size-44 shrink-0">
      <defs>
        <radialGradient id="orbit-core" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.9" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
        </radialGradient>
      </defs>
      {[34, 47, 60].map((r) => (
        <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="var(--border)" strokeDasharray="2 5" />
      ))}
      <g
        className={cn(
          'origin-center motion-reduce:animate-none',
          active ? 'animate-[spin_18s_linear_infinite]' : '',
        )}
        style={{ transformBox: 'fill-box', transformOrigin: '100px 100px' }}
      >
        {dots.map((d) => (
          <circle
            key={d.i}
            cx={d.x}
            cy={d.y}
            r={3.4}
            fill={d.i % 4 === 0 ? 'var(--st-accepted)' : 'var(--primary)'}
            className="m-check-pop"
            style={{ transformOrigin: `${d.x}px ${d.y}px` }}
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
      <circle cx="100" cy="100" r="7" fill="var(--primary)" />
    </svg>
  )
}
