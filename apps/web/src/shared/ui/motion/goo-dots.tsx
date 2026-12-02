'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { prefersReducedMotion, spring, useSpringLoop } from './spring'

/** designbookmark "Goo thinking" tokens: 점 가로 300·22, 튀어 오름 420·14(속도 −95), 방울 300·26, 합쳐질 때 커짐 300·24 */
const DOT = 9
const HOP_V = -95
const HOP_GAP = 0.16
const HOP_REST = 0.46
// 점 셋(9px, 13px 간격, 폭 35px)을 64px 상자 가운데에: (64 - 35) / 2 = 14.5
const restX = (i: number) => 14.5 + i * 13
const MERGED_X = 32 - DOT / 2

/**
 * 끈적하게 튀는 점 세 개(designbookmark "Goo thinking"의 움직임을 새로 구현, 008 contracts/ui-motion.md).
 * 생각하는 동안 점이 차례로 튀어 오르고, 필터가 이웃 점을 늘여 붙인다. `merging`이 되면 가운데로 모여 한 방울이 되고 가라앉는다.
 * 64×40 상자 안에 그린다(부모가 말풍선). 장식이라 aria-hidden이다.
 */
export function GooDots({ merging, onMerged }: { merging: boolean; onMerged?: () => void }) {
  const filterId = `dotgoo-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const dotRefs = useRef<(HTMLElement | null)[]>([])
  const [s] = useState(() => ({
    dots: [0, 1, 2].map((i) => ({ x: spring(restX(i), 300, 22), y: spring(0, 420, 14) })),
    drop: spring(1, 300, 26),
    big: spring(1, 300, 24),
  }))
  const [list] = useState(() => [...s.dots.flatMap((d) => [d.x, d.y]), s.drop, s.big])
  const render = useCallback(() => {
    const scale = Math.min(1.2, Math.max(0, s.drop.x)) * s.big.x
    s.dots.forEach((d, i) => {
      const el = dotRefs.current[i]
      if (el)
        el.style.transform = `translate(${d.x.x.toFixed(2)}px,${(15.5 + d.y.x).toFixed(2)}px) scale(${scale.toFixed(3)})`
    })
  }, [s])
  const kick = useSpringLoop(list, render)

  // 생각하는 동안: 왼쪽부터 한 점씩 튀고, 세 번째 뒤에 잠깐 쉰다
  useEffect(() => {
    if (merging || prefersReducedMotion()) return
    let k = 0
    let timer: ReturnType<typeof setTimeout>
    const hop = () => {
      const dot = s.dots[k % 3]
      if (dot) dot.y.v = HOP_V
      k += 1
      kick()
      timer = setTimeout(hop, (k % 3 ? HOP_GAP : HOP_REST) * 1000)
    }
    timer = setTimeout(hop, 300)
    return () => clearTimeout(timer)
  }, [merging, s, kick])

  // 답이 오면: 가운데로 모여 커졌다가(0.45초) 가라앉고, 0.6초에 말풍선을 연다
  const done = useRef(onMerged)
  done.current = onMerged
  useEffect(() => {
    if (!merging) return
    for (const d of s.dots) {
      d.x.to(MERGED_X)
      d.y.to(0)
    }
    s.big.to(1.45)
    kick()
    const sink = setTimeout(() => {
      s.drop.to(0)
      kick()
    }, 450)
    const open = setTimeout(() => done.current?.(), prefersReducedMotion() ? 0 : 600)
    return () => {
      clearTimeout(sink)
      clearTimeout(open)
    }
  }, [merging, s, kick])

  return (
    <span aria-hidden className="pointer-events-none absolute top-0 left-0 block h-10 w-16">
      <svg width="0" height="0" className="absolute">
        <filter id={filterId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="3.2" result="b" />
          <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8" />
        </filter>
      </svg>
      <span className="absolute inset-0 block" style={{ filter: `url(#${filterId})` }}>
        {[0, 1, 2].map((i) => (
          <i
            key={i}
            ref={(el) => {
              dotRefs.current[i] = el
            }}
            className="absolute top-0 left-0 block size-[9px] rounded-full bg-primary will-change-transform"
            style={{ transform: `translate(${restX(i)}px,15.5px)` }}
          />
        ))}
      </span>
    </span>
  )
}
