'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'

type Rect = { top: number; left: number; width: number; height: number }

/** display: contents 래퍼(예: 목록 안의 li)를 건너뛴 실제 묶음 요소 */
function rootOf(mark: HTMLElement): HTMLElement | null {
  let node = mark.parentElement
  while (node && getComputedStyle(node).display === 'contents') node = node.parentElement
  return node
}

/**
 * 묶음 안에서 선택된 항목(selector) 아래로 미끄러지는 표시. 사이드바 내비게이션과 같은 움직임을 탭·세그먼트·목록에 준다.
 * 묶음(가장 가까운 부모)은 relative여야 하고, 항목은 표시 위에 그려지도록 relative z-10을 둔다.
 * 부모의 ref는 자식의 레이아웃 효과보다 늦게 붙으므로, 부모를 ref로 받지 않고 표시 자신에서 찾는다.
 */
export function SlidingMark({
  selector,
  watch,
  className,
}: {
  selector: string
  watch: unknown
  className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const [rect, setRect] = useState<Rect | null>(null)
  const [ready, setReady] = useState(false)

  useLayoutEffect(() => {
    const mark = ref.current
    const root = mark ? rootOf(mark) : null
    if (!root) return
    const measure = () => {
      const el = root.querySelector<HTMLElement>(selector)
      setRect(
        el
          ? { top: el.offsetTop, left: el.offsetLeft, width: el.offsetWidth, height: el.offsetHeight }
          : null,
      )
    }
    measure()
    // 첫 위치는 움직이지 않고 놓고, 그 뒤 바뀔 때만 미끄러진다
    const frame = requestAnimationFrame(() => setReady(true))
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [selector, watch])

  return (
    <span
      ref={ref}
      aria-hidden
      className={cn(
        'pointer-events-none absolute top-0 left-0',
        !rect && 'hidden',
        ready && 'transition-[transform,width,height] duration-300 ease-out motion-reduce:transition-none',
        className,
      )}
      style={
        rect
          ? {
              transform: `translate(${rect.left}px, ${rect.top}px)`,
              width: rect.width,
              height: rect.height,
            }
          : undefined
      }
    />
  )
}
