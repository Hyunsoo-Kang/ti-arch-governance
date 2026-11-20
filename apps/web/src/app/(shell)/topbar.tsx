import type { Schemas } from '@tig/api-client'
import { getTranslations } from 'next-intl/server'
import { LogoutButton } from '@/features/auth/logout-button'
import { MobileNav } from './mobile-nav'
import type { NavGroup } from './nav-items'
import { type Theme, ThemeToggle } from './theme-toggle'
import { TopbarFrame } from './topbar-frame'

export async function Topbar({
  me,
  groups,
  themeCookie,
}: {
  me: Schemas['MeDto']
  groups: NavGroup[]
  themeCookie: Theme | null
}) {
  const t = await getTranslations()
  const roles = me.roles.map((r) =>
    [t(`role.${r.role}`), r.architectArea, r.division?.name].filter(Boolean).join(' · '),
  )

  return (
    <TopbarFrame>
      <MobileNav groups={groups} />
      <span className="flex-1" />
      <div className="app-no-drag flex items-center gap-2 sm:gap-4">
        <ThemeToggle cookie={themeCookie} saved={me.theme} />
        <span
          aria-hidden
          className="hidden h-6 w-px bg-border sm:block group-data-[hero=true]/top:bg-white/30"
        />
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="grid size-9 shrink-0 place-items-center rounded-full bg-navy text-sm font-black text-white"
          >
            {me.name.slice(0, 1)}
          </span>
          <div className="hidden min-w-0 md:block">
            <p className="truncate text-sm font-bold text-foreground group-data-[hero=true]/top:text-white">
              {me.name}
            </p>
            <p className="max-w-56 truncate text-xs text-muted group-data-[hero=true]/top:text-white/80">
              {roles.length > 0 ? roles.join(', ') : t('home.noRoles')}
            </p>
          </div>
        </div>
        <LogoutButton className="group-data-[hero=true]/top:text-white/85 group-data-[hero=true]/top:hover:bg-white/15 group-data-[hero=true]/top:hover:text-white" />
      </div>
    </TopbarFrame>
  )
}
