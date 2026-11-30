'use client'

import { type RefObject, useLayoutEffect, useState } from 'react'
import { cn } from '@/shared/lib/cn'

type Rect = { top: number; left: number; width: number; height: number }

/**
 * 묶음 안에서 선택된 항목(selector) 아래로 미끄러지는 표시. 사이드바 내비게이션과 같은 움직임을 탭·세그먼트에 준다.
 * 컨테이너는 relative여야 하고, 항목은 표시 위에 그려지도록 relative z-10을 둔다.
 */
export function SlidingMark({
  container,
  selector,
  watch,
  className,
}: {
  container: RefObject<HTMLElement | null>
  selector: string
  watch: unknown
  className?: string
}) {
  const [rect, setRect] = useState<Rect | null>(null)
  const [ready, setReady] = useState(false)

  useLayoutEffect(() => {
    const root = container.current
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
  }, [container, selector, watch])

  if (!rect) return null
  return (
    <span
      aria-hidden
      className={cn(
        'pointer-events-none absolute top-0 left-0',
        ready && 'transition-[transform,width,height] duration-300 ease-out motion-reduce:transition-none',
        className,
      )}
      style={{
        transform: `translate(${rect.left}px, ${rect.top}px)`,
        width: rect.width,
        height: rect.height,
      }}
    />
  )
}
