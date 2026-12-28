'use client'

import { ChevronsLeft, ChevronsRight, Compass, Plus } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useLayoutEffect, useRef, useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { NAV_ICONS as ICONS } from './nav-icons'
import type { NavAction, NavGroup, NavItem } from './nav-items'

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
  const [mark, setMark] = useState<{ top: number; height: number; left: number; width: number } | null>(null)
  const items = groups.flatMap((g) => g.items)
  const active = items
    .filter((item) => isActive(pathname, item))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href

  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const measure = () => {
      const el = list.querySelector<HTMLElement>('[aria-current="page"]')
      setMark(
        el
          ? { top: el.offsetTop, height: el.offsetHeight, left: el.offsetLeft, width: el.offsetWidth }
          : null,
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(list)
    return () => observer.disconnect()
  }, [active, collapsed])

  return (
    <div ref={listRef} className="relative flex flex-col">
      {mark ? (
        <span
          aria-hidden
          className="absolute top-0 left-0 rounded-lg bg-surface-2 transition-[transform,height,width] duration-300 ease-out"
          style={{
            transform: `translate(${mark.left}px, ${mark.top}px)`,
            height: mark.height,
            width: mark.width,
          }}
        />
      ) : null}
      {groups.map((group, index) => (
        <div key={group.label} className="flex flex-col gap-px">
          {collapsed ? (
            index > 0 ? (
              <span aria-hidden className="mx-auto my-2.5 h-px w-5 bg-border" />
            ) : null
          ) : (
            <p
              className={cn(
                'flex h-7 items-end px-2.5 pb-1 text-[11px] font-medium whitespace-nowrap text-muted',
                index > 0 && 'mt-4',
              )}
            >
              {group.label}
            </p>
          )}
          {group.items.map((item) => {
            const Icon = ICONS[item.icon]
            const current = item.href === active
            const child = Boolean(item.parent)
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={current ? 'page' : undefined}
                aria-label={collapsed ? item.label : undefined}
                className={cn(
                  'group/item relative flex h-9 items-center gap-2.5 rounded-lg text-[13px] whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                  collapsed ? 'mx-auto w-9 justify-center px-0' : child ? 'pr-2.5 pl-9' : 'px-2.5',
                  current
                    ? 'font-semibold text-foreground'
                    : 'font-medium text-muted hover:bg-surface-2/60 hover:text-foreground',
                )}
              >
                {child && !collapsed ? (
                  <span
                    aria-hidden
                    className="absolute -top-1.5 left-[17px] h-6 w-3 rounded-bl-md border-b border-l border-muted/45"
                  />
                ) : (
                  <Icon
                    aria-hidden
                    strokeWidth={1.75}
                    className={cn(
                      'shrink-0',
                      child ? 'size-3.5' : 'size-4',
                      current ? 'text-foreground' : 'text-muted group-hover/item:text-foreground',
                    )}
                  />
                )}
                {collapsed ? null : <span>{item.label}</span>}
                {collapsed ? (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute left-full z-50 ml-3 -translate-x-1 rounded-md bg-foreground px-2 py-1 text-xs font-medium text-background opacity-0 transition group-hover/item:translate-x-0 group-hover/item:opacity-100 group-focus-visible/item:opacity-100"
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
      className="flex min-w-0 items-center gap-2.5 rounded-lg focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-navy text-white">
        <Compass aria-hidden strokeWidth={1.75} className="size-[18px]" />
      </span>
      <span className={cn('min-w-0', collapsed && 'sr-only')}>
        <span className="block truncate text-[13px] font-semibold text-foreground">{t('name')}</span>
        <span className="block truncate text-[11px] text-muted">{t('subtitle')}</span>
      </span>
    </Link>
  )
}

export function Sidebar({
  groups,
  initialCollapsed,
  actions,
}: {
  groups: NavGroup[]
  initialCollapsed: boolean
  actions: NavAction[]
}) {
  const pathname = usePathname()
  const action =
    actions.find((a) => a.prefix && (pathname === a.prefix || pathname.startsWith(`${a.prefix}/`))) ??
    actions.find((a) => !a.prefix) ??
    actions[0] ??
    null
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
        'group/aside relative z-40 hidden shrink-0 flex-col border-r bg-surface px-2.5 pt-3.5 pb-3 transition-[width] duration-300 ease-out lg:flex',
        collapsed ? 'w-16' : 'w-60',
      )}
    >
      <div
        className={cn(
          'group/head relative flex h-9 items-center gap-2 px-1',
          collapsed && 'justify-center px-0',
        )}
      >
        <Brand collapsed={collapsed} />
        <button
          type="button"
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? t('expand') : t('collapse')}
          className={cn(
            'grid shrink-0 place-items-center rounded-lg text-muted transition-[opacity,color,background-color] hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
            collapsed
              ? 'absolute inset-y-0 left-1/2 size-9 -translate-x-1/2 bg-surface-2 opacity-0 group-hover/head:opacity-100'
              : 'ml-auto size-6 opacity-0 group-hover/aside:opacity-100',
          )}
        >
          {collapsed ? (
            <ChevronsRight aria-hidden strokeWidth={1.75} className="size-4" />
          ) : (
            <ChevronsLeft aria-hidden strokeWidth={1.75} className="size-4" />
          )}
        </button>
      </div>
      {action ? (
        <Link
          href={action.href}
          aria-label={collapsed ? action.label : undefined}
          className={cn(
            'mt-4 flex h-9 items-center gap-2 rounded-lg border bg-background px-2.5 text-[13px] font-semibold whitespace-nowrap text-foreground transition-colors hover:border-muted/60 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
            collapsed && 'justify-center px-0',
          )}
        >
          <Plus aria-hidden strokeWidth={2} className="size-4 shrink-0" />
          <span className={cn(collapsed && 'sr-only')}>{action.label}</span>
        </Link>
      ) : null}
      <nav aria-label={t('main')} className="mt-3 min-h-0 flex-1 overflow-y-auto">
        <NavList groups={groups} collapsed={collapsed} />
      </nav>
      <div
        className={cn(
          'px-2.5 pt-3 transition-opacity duration-200',
          collapsed && 'pointer-events-none opacity-0',
        )}
      >
        <img src="/logo.svg" alt={tApp('company')} className="logo-light h-auto w-16 opacity-70" />
        <img src="/logo-white.svg" alt="" aria-hidden className="logo-dark h-auto w-16 opacity-70" />
      </div>
    </aside>
  )
}
