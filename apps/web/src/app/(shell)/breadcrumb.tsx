'use client'

import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { NAV_ICONS } from './nav-icons'
import type { NavGroup } from './nav-items'
import { useOverHero } from './topbar-frame'
import { cn } from '@/shared/lib/cn'

/** 마지막 경로로 하위 화면 이름을 정한다(그 밖은 "상세") */
function subpageOf(pathname: string) {
  const last = pathname.split('/').at(-1)
  return last === 'new'
    ? 'crumb.new'
    : last === 'edit'
      ? 'crumb.edit'
      : last === 'compare'
        ? 'crumb.compare'
        : last === 'graph'
          ? 'crumb.graph'
          : pathname === '/adrs/import'
            ? 'crumb.import'
            : 'detail'
}

export function Breadcrumb({ groups }: { groups: NavGroup[] }) {
  const t = useTranslations('nav')
  const pathname = usePathname()
  const over = useOverHero()
  const found = groups
    .flatMap((group) => group.items.map((item) => ({ group, item })))
    .filter(({ item }) => (item.exact ? pathname === item.href : pathname.startsWith(item.href)))
    .sort((a, b) => b.item.href.length - a.item.href.length)[0]
  if (!found) return null
  const Icon = NAV_ICONS[found.item.icon]
  const detail = !found.item.exact && pathname !== found.item.href
  const crumbs: { label: string; href?: string; wide?: boolean }[] = [
    ...(found.item.exact ? [] : [{ label: found.group.label, wide: true }]),
    ...(found.item.parent ? [{ ...found.item.parent, wide: true }] : []),
    { label: found.item.label, href: found.item.href },
    ...(detail ? [{ label: t(subpageOf(pathname)) }] : []),
  ]

  return (
    <nav aria-label={t('location')} className="m-wipe-right flex min-w-0 items-center gap-3">
      <span
        aria-hidden
        className={cn(
          'grid size-9 shrink-0 place-items-center rounded-xl',
          over ? 'bg-white/15 text-white backdrop-blur' : 'bg-primary/10 text-link',
        )}
      >
        <Icon className="size-[18px]" />
      </span>
      <ol className="flex min-w-0 items-center gap-1.5 text-sm">
        {crumbs.map((crumb, i) => {
          const last = i === crumbs.length - 1
          const tone = cn(over ? 'text-white/75' : 'text-muted')
          return (
            <li
              key={crumb.label}
              className={cn('flex min-w-0 items-center gap-1.5', crumb.wide && 'max-sm:hidden')}
            >
              {i > 0 ? (
                <ChevronRight
                  aria-hidden
                  className={cn('size-3.5 shrink-0 max-sm:hidden', over ? 'text-white/60' : 'text-muted')}
                />
              ) : null}
              {last ? (
                <span
                  aria-current="page"
                  className={cn('truncate font-black', over ? 'text-white' : 'text-foreground')}
                >
                  {crumb.label}
                </span>
              ) : crumb.href ? (
                <Link href={crumb.href} className={cn('truncate font-bold hover:underline', tone)}>
                  {crumb.label}
                </Link>
              ) : (
                <span className={cn('truncate font-bold', tone)}>{crumb.label}</span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
