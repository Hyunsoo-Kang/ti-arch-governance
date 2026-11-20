'use client'

import { usePathname } from 'next/navigation'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'

const HERO_PAGES = new Set(['/'])

export function TopbarFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const ref = useRef<HTMLElement>(null)
  const [scrolled, setScrolled] = useState(false)
  const hero = HERO_PAGES.has(pathname)

  useEffect(() => {
    const scroller = ref.current?.parentElement
    if (!scroller) return
    const update = () => setScrolled(scroller.scrollTop > 24)
    update()
    scroller.addEventListener('scroll', update, { passive: true })
    return () => scroller.removeEventListener('scroll', update)
  }, [pathname])

  const over = hero && !scrolled
  return (
    <header
      ref={ref}
      data-hero={over}
      className={cn(
        'app-drag group/top sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b px-4 transition-[background-color,border-color] duration-300 sm:px-6 lg:px-8',
        over ? 'border-transparent bg-transparent' : 'bg-background/80 backdrop-blur',
      )}
    >
      {children}
    </header>
  )
}
