'use client'

import { type RefObject, useEffect, useState } from 'react'

const ROW = 56
const HEAD = 44
const MOBILE_ROWS = 10
const WIDE = '(min-width: 1024px)'

export function useFitRows(box: RefObject<HTMLElement | null>): {
  limit: number | null
  rowStyle: { height: number } | undefined
} {
  const [limit, setLimit] = useState<number | null>(null)
  const [height, setHeight] = useState<number | null>(null)

  useEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => {
      if (!window.matchMedia(WIDE).matches) {
        setLimit(MOBILE_ROWS)
        setHeight(null)
        return
      }
      const space = el.clientHeight - HEAD
      const rows = Math.max(3, Math.floor(space / ROW))
      setLimit(rows)
      setHeight(Math.floor((space / rows) * 100) / 100)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [box])

  return { limit, rowStyle: height ? { height } : undefined }
}
