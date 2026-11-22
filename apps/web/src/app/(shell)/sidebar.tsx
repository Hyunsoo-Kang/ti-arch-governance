'use client'

import { ChevronLeft, Compass, PanelLeftClose, Plus } from 'lucide-react'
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
    <div ref={listRef} className="relative flex flex-col">
      {mark ? (
        <span
          aria-hidden
          className="absolute inset-x-0 rounded-xl border bg-background shadow-card transition-[transform,height] duration-500 ease-[cubic-bezier(0.34,1.3,0.64,1)]"
          style={{ transform: `translateY(${mark.top}px)`, height: mark.height }}
        >
          <span className="absolute top-1/2 left-0 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary" />
        </span>
      ) : null}
      {groups.map((group, index) => (
        <div key={group.label} className="flex flex-col gap-1">
          <div
            className={cn(
              'flex h-8 items-center gap-2 px-3 transition-opacity',
              index > 0 && 'mt-3',
              collapsed && 'opacity-0',
            )}
          >
            <span className="text-[10px] font-black tracking-[0.18em] whitespace-nowrap text-muted/80 uppercase">
              {group.label}
            </span>
            <span aria-hidden className="h-px flex-1 bg-border" />
          </div>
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
                  'group/item relative flex h-11 items-center gap-3 rounded-xl px-2 text-sm font-bold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                  current ? 'text-brand' : 'text-muted hover:bg-surface-2/60 hover:text-foreground',
                )}
              >
                <span
                  className={cn(
                    'grid size-8 shrink-0 place-items-center rounded-[10px] transition-[background-color,color,box-shadow] duration-300',
                    current
                      ? 'bg-gradient-to-br from-primary to-[#00a3e0] text-white shadow-[0_4px_12px_-2px_rgb(30_100_220/0.45)]'
                      : 'bg-surface-2/70 text-muted group-hover/item:bg-primary/10 group-hover/item:text-primary',
                  )}
                >
                  <Icon aria-hidden className="size-[18px]" />
                </span>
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
      <span className={cn('min-w-0 transition-opacity duration-200', collapsed && 'sr-only')}>
        <span className="block truncate text-sm font-black text-brand">{t('name')}</span>
        <span className="block truncate text-[11px] font-bold tracking-[0.2em] text-muted">ARCHITECTURE</span>
      </span>
    </Link>
  )
}

export interface SidebarAction {
  href: string
  label: string
}

export function Sidebar({
  groups,
  initialCollapsed,
  action,
}: {
  groups: NavGroup[]
  initialCollapsed: boolean
  action?: SidebarAction | null
}) {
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
        'relative hidden shrink-0 flex-col border-r bg-gradient-to-b from-surface via-surface to-background px-3 pt-4 pb-3 transition-[width] duration-300 ease-[cubic-bezier(0.34,1.2,0.64,1)] lg:flex',
        collapsed ? 'w-[76px]' : 'w-[260px]',
      )}
    >
      <div className={cn('flex h-10 items-center gap-2 pl-1', collapsed && 'flex-col gap-3 pl-0')}>
        <Brand collapsed={collapsed} />
        <button
          type="button"
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? t('expand') : t('collapse')}
          className={cn(
            'grid size-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
            collapsed
              ? 'absolute top-1/2 -right-4 z-10 size-7 -translate-y-1/2 rounded-full border bg-background shadow-card'
              : 'ml-auto',
          )}
        >
          {collapsed ? (
            <ChevronLeft aria-hidden className="size-3.5 rotate-180" />
          ) : (
            <PanelLeftClose aria-hidden className="size-4" />
          )}
        </button>
      </div>
      {action ? (
        <Link
          href={action.href}
          aria-label={collapsed ? action.label : undefined}
          className={cn(
            'group/cta mt-6 flex h-11 items-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-action to-primary px-3 text-sm font-black whitespace-nowrap text-white shadow-[0_8px_20px_-8px_rgb(30_100_220/0.6)] transition-[filter,transform] hover:brightness-110 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none',
            collapsed && 'justify-center px-0',
          )}
        >
          <Plus
            aria-hidden
            className="size-5 shrink-0 transition-transform duration-300 group-hover/cta:rotate-90"
          />
          <span className={cn('transition-opacity duration-200', collapsed && 'sr-only')}>
            {action.label}
          </span>
        </Link>
      ) : null}
      <nav aria-label={t('main')} className="mt-5 min-h-0 flex-1 overflow-y-auto">
        <NavList groups={groups} collapsed={collapsed} />
      </nav>
      <div
        className={cn(
          'mt-3 flex items-center gap-3 rounded-xl border bg-background/70 px-3 py-2.5 transition-opacity duration-200',
          collapsed && 'pointer-events-none opacity-0',
        )}
      >
        <img src="/logo.svg" alt={tApp('company')} className="logo-light h-auto w-20" />
        <img src="/logo-white.svg" alt="" aria-hidden className="logo-dark h-auto w-20" />
        <span className="ml-auto text-[10px] font-bold tracking-wide text-muted">{tApp('team')}</span>
      </div>
    </aside>
  )
}
