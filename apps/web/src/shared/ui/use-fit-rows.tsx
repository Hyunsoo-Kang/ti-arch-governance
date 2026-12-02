'use client'

import { createContext, type ReactNode, type RefObject, useContext, useLayoutEffect, useState } from 'react'
import { type Fit, FIT_COOKIE as COOKIE } from './fit-cookie'

const ROW = 56
const HEAD = 44
const MOBILE_ROWS = 10
const WIDE = '(min-width: 1024px)'

/**
 * 표마다 마지막으로 잰 행 수·높이(쿠키). 서버가 처음 그릴 때부터 같은 줄 수·높이로 그려
 * 새로고침 때 표 줄이 없다가 생기거나 크기가 바뀌지 않게 한다.
 */
const FitContext = createContext<Record<string, Fit>>({})

export function FitRowsProvider({ value, children }: { value: Record<string, Fit>; children: ReactNode }) {
  return <FitContext.Provider value={value}>{children}</FitContext.Provider>
}

/** 표 상자 높이에 맞는 행 수와 행 높이. `key`는 표마다 다른 이름(쿠키에 기억), `row`는 행의 최소 높이(기본 56px) */
export function useFitRows(
  box: RefObject<HTMLElement | null>,
  key: string,
  row: number = ROW,
): {
  limit: number | null
  rowStyle: { height: number } | undefined
} {
  const remembered = useContext(FitContext)[key]
  const [limit, setLimit] = useState<number | null>(remembered?.limit ?? null)
  const [height, setHeight] = useState<number | null>(remembered?.height ?? null)

  // 화면에 그리기 전에 재서, 기억한 값과 다르면 첫 화면부터 바로잡는다
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => {
      let rows = MOBILE_ROWS
      let size: number | null = null
      if (window.matchMedia(WIDE).matches) {
        const space = el.clientHeight - HEAD
        rows = Math.max(3, Math.floor(space / row))
        size = Math.floor((space / rows) * 100) / 100
      }
      setLimit(rows)
      setHeight(size)
      document.cookie = `${COOKIE}${key}=${rows}:${size ?? 0}; path=/; max-age=31536000; samesite=lax`
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [box, key, row])

  return { limit, rowStyle: height ? { height } : undefined }
}
