'use client'

import { ChevronLeft, Compass } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { NAV_ICONS as ICONS } from './nav-icons'
import type { NavGroup, NavItem } from './nav-items'

const COOKIE = 'tig_sidebar'
const YEAR = 60 * 60 * 24 * 365

function isActive(pathname: string, item: NavItem): boolean {
  return item.exact ? pathname === item.href : pathname.startsWith(item.href)
}

export function NavList({
  groups,
  collapsed = false,
  onNavigate,
}: {
  groups: NavGroup[]
  collapsed?: boolean
  onNavigate?: () => void
}) {
  const pathname = usePathname()
  const listRef = useRef<HTMLDivElement>(null)
  const [mark, setMark] = useState<{ top: number; height: number } | null>(null)
  const items = groups.flatMap((g) => g.items)
  const active = items
    .filter((item) => isActive(pathname, item))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href

  useLayoutEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>('[aria-current="page"]')
    setMark(el ? { top: el.offsetTop, height: el.offsetHeight } : null)
  }, [active, collapsed])

  return (
    <div ref={listRef} className="relative flex flex-col gap-0.5">
      {mark ? (
        <span
          aria-hidden
          className="absolute inset-x-0 rounded-xl bg-primary/12 transition-[transform,height] duration-500 ease-[cubic-bezier(0.34,1.3,0.64,1)]"
          style={{ transform: `translateY(${mark.top}px)`, height: mark.height }}
        />
      ) : null}
      {groups.map((group) => (
        <div key={group.label} className="flex flex-col gap-0.5">
          <p
            className={cn(
              'mt-4 mb-1 h-4 truncate px-3 text-[11px] font-bold tracking-wide text-muted transition-opacity first:mt-0',
              collapsed && 'opacity-0',
            )}
          >
            {group.label}
          </p>
          {group.items.map((item) => {
            const Icon = ICONS[item.icon]
            const current = item.href === active
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={current ? 'page' : undefined}
                aria-label={collapsed ? item.label : undefined}
                className={cn(
                  'group/item relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-bold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                  current ? 'text-brand' : 'text-muted hover:bg-surface-2/60 hover:text-foreground',
                )}
              >
                <Icon aria-hidden className={cn('size-5 shrink-0', current && 'text-link')} />
                <span className={cn('transition-opacity duration-200', collapsed && 'opacity-0')}>
                  {item.label}
                </span>
                {collapsed ? (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute left-full z-50 ml-3 -translate-x-1 rounded-md bg-foreground px-2 py-1 text-xs font-bold text-background opacity-0 shadow-card transition group-hover/item:translate-x-0 group-hover/item:opacity-100 group-focus-visible/item:opacity-100"
                  >
                    {item.label}
                  </span>
                ) : null}
              </Link>
            )
          })}
        </div>
      ))}
    </div>
  )
}

export function Brand({ collapsed = false }: { collapsed?: boolean }) {
  const t = useTranslations('app')
  return (
    <Link
      href="/"
      className="flex min-w-0 items-center gap-3 rounded-xl focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-navy text-white shadow-card">
        <Compass aria-hidden className="size-5" />
      </span>
      <span className={cn('min-w-0 transition-opacity duration-200', collapsed && 'opacity-0')}>
        <span className="block truncate text-sm font-black text-brand">{t('name')}</span>
        <span className="block truncate text-[11px] font-bold tracking-[0.2em] text-muted">ARCHITECTURE</span>
      </span>
    </Link>
  )
}

export function Sidebar({ groups, initialCollapsed }: { groups: NavGroup[]; initialCollapsed: boolean }) {
  const t = useTranslations('nav')
  const tApp = useTranslations('app')
  const [collapsed, setCollapsed] = useState(initialCollapsed)

  function toggle() {
    const next = !collapsed
    setCollapsed(next)
    document.cookie = next
      ? `${COOKIE}=collapsed; path=/; max-age=${YEAR}; samesite=lax`
      : `${COOKIE}=; path=/; max-age=0`
  }

  return (
    <aside
      aria-label={t('main')}
      className={cn(
        'relative hidden shrink-0 flex-col border-r bg-surface px-3 py-4 transition-[width] duration-300 ease-[cubic-bezier(0.34,1.2,0.64,1)] lg:flex',
        collapsed ? 'w-[72px]' : 'w-64',
      )}
    >
      <div className="flex h-10 items-center pl-1.5">
        <Brand collapsed={collapsed} />
      </div>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={!collapsed}
        aria-label={collapsed ? t('expand') : t('collapse')}
        className="absolute top-1/2 -right-3 z-10 grid size-6 -translate-y-1/2 place-items-center rounded-full border bg-background text-muted shadow-card transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
      >
        <ChevronLeft
          aria-hidden
          className={cn('size-3.5 transition-transform duration-300', collapsed && 'rotate-180')}
        />
      </button>
      <nav aria-label={t('main')} className="mt-8 flex-1">
        <NavList groups={groups} collapsed={collapsed} />
      </nav>
      <div className={cn('px-1.5 transition-opacity duration-200', collapsed && 'opacity-0')}>
        <img src="/logo.svg" alt={tApp('company')} className="logo-light h-auto w-24" />
        <img src="/logo-white.svg" alt="" aria-hidden className="logo-dark h-auto w-24" />
      </div>
    </aside>
  )
}
