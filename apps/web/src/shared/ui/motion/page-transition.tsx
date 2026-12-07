'use client'

import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'

/**
 * 화면을 옮길 때마다 본문이 아래에서 올라오며 드러난다. 주소(경로)가 바뀔 때만 — 필터·쪽 번호처럼
 * 검색어만 바뀌는 이동은 같은 화면이라 다시 그리지 않는다
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  return (
    <div key={pathname} className="m-page-in h-full">
      {children}
    </div>
  )
}
