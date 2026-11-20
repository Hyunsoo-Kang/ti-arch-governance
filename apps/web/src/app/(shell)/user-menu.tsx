'use client'

import { ChevronDown, LogOut } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { DropdownMenu } from 'radix-ui'
import { useLogout } from '@/features/auth/use-logout'
import { cn } from '@/shared/lib/cn'
import { type Theme, ThemeToggle } from './theme-toggle'
import { useOverHero } from './topbar-frame'

export function UserMenu({
  name,
  email,
  roles,
  theme,
}: {
  name: string
  email: string
  roles: string[]
  theme: { cookie: Theme | null; saved: Theme }
}) {
  const t = useTranslations()
  const logout = useLogout()
  const over = useOverHero()
  const initial = name.slice(0, 1)

  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        className={cn(
          'app-no-drag group flex h-11 items-center gap-2.5 rounded-full border py-1 pr-3 pl-1 transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
          over
            ? 'border-white/25 bg-white/10 backdrop-blur hover:bg-white/20'
            : 'bg-surface shadow-card hover:border-muted data-[state=open]:border-primary',
        )}
      >
        <span
          aria-hidden
          data-initial={initial}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-navy text-sm font-black text-white ring-2 ring-white/30 before:content-[attr(data-initial)]"
        />
        <span
          className={cn(
            'hidden max-w-32 truncate text-sm font-bold md:block',
            over ? 'text-white' : 'text-foreground',
          )}
        >
          {name}
        </span>
        <span className="sr-only"> {t('nav.userMenu')}</span>
        <ChevronDown
          aria-hidden
          className={cn(
            'size-4 transition-transform duration-300 group-data-[state=open]:rotate-180',
            over ? 'text-white/80' : 'text-muted',
          )}
        />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={10}
          className="m-menu-in z-50 w-72 rounded-2xl border bg-background p-2 shadow-[0_24px_60px_-20px_rgb(5_20_105/0.35)]"
        >
          <div className="flex items-center gap-3 rounded-xl bg-surface px-3 py-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-navy text-base font-black text-white">
              {initial}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-black text-foreground">{name}</p>
              <p className="truncate text-xs text-muted">{email}</p>
            </div>
          </div>
          <div className="px-3 pt-3 pb-2">
            <p className="text-[11px] font-bold tracking-wide text-muted">{t('nav.roles')}</p>
            {roles.length > 0 ? (
              <ul className="mt-1.5 flex flex-wrap gap-1.5">
                {roles.map((role) => (
                  <li
                    key={role}
                    className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-brand"
                  >
                    {role}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-xs font-bold text-st-needs">{t('home.noRoles')}</p>
            )}
          </div>
          <DropdownMenu.Separator className="my-1.5 h-px bg-border" />
          <div className="flex items-center justify-between px-3 py-2">
            <span className="text-sm font-bold text-foreground">{t('theme.label')}</span>
            <ThemeToggle cookie={theme.cookie} saved={theme.saved} />
          </div>
          <DropdownMenu.Separator className="my-1.5 h-px bg-border" />
          <DropdownMenu.Item
            onSelect={logout}
            className="flex h-10 cursor-pointer items-center gap-2.5 rounded-xl px-3 text-sm font-bold text-foreground outline-none data-[highlighted]:bg-surface-2"
          >
            <LogOut aria-hidden className="size-4 text-muted" />
            {t('auth.logout')}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
