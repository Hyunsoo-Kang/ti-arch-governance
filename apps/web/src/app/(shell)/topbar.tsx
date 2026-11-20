import type { Schemas } from '@tig/api-client'
import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'
import { Breadcrumb } from './breadcrumb'
import { CommandPalette } from './command-palette'
import { DivisionFilter } from './division-filter'
import { MobileNav } from './mobile-nav'
import { NotificationBell } from './notification-bell'
import type { NavGroup } from './nav-items'
import type { Theme } from './theme-toggle'
import { TopbarFrame } from './topbar-frame'
import { UserMenu } from './user-menu'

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

  const divisions = [
    ...new Map(me.roles.flatMap((r) => (r.division ? [[r.division.code, r.division.name] as const] : []))),
  ].map(([code, name]) => ({ code, name }))

  return (
    <TopbarFrame>
      <MobileNav groups={groups} />
      <div className="min-w-0 flex-1">
        <Breadcrumb groups={groups} />
      </div>
      <div className="flex items-center gap-2 sm:gap-3">
        <Suspense>
          <DivisionFilter divisions={divisions} />
        </Suspense>
        <CommandPalette screens={groups.flatMap((g) => g.items)} />
        <NotificationBell />
      </div>
      <UserMenu
        name={me.name}
        email={me.email}
        roles={roles}
        theme={{ cookie: themeCookie, saved: me.theme }}
      />
    </TopbarFrame>
  )
}
