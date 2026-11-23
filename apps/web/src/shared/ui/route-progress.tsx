'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'

/**
 * 페이지 이동 중 상단 얇은 진행 막대. 내부 링크를 누르면 시작하고, 주소가 바뀌면 끝낸다.
 * 화면 모양을 흉내 내는 스켈레톤 대신 써서 머리 영역(이미지 히어로)이 깜빡이거나 깨지지 않게 한다.
 */
export function RouteProgress() {
  const pathname = usePathname()
  const search = useSearchParams()
  const [active, setActive] = useState(false)

  useEffect(() => {
    setActive(false)
  }, [pathname, search])

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const anchor = (event.target as Element | null)?.closest('a')
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return
      const url = new URL(anchor.href, window.location.href)
      if (url.origin !== window.location.origin) return
      if (url.pathname === window.location.pathname && url.search === window.location.search) return
      setActive(true)
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])

  // 화면을 못 찾는 등 주소가 안 바뀌는 경우에도 계속 남지 않게 8초 뒤 닫는다
  useEffect(() => {
    if (!active) return
    const id = window.setTimeout(() => setActive(false), 8000)
    return () => window.clearTimeout(id)
  }, [active])

  return (
    <div
      aria-hidden
      className={`pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5 overflow-hidden transition-opacity duration-300 ${active ? 'opacity-100' : 'opacity-0'}`}
    >
      <div className="route-progress h-full w-1/3 bg-cyan" />
    </div>
  )
}
