import type { Schemas } from '@tig/api-client'
import { getTranslations } from 'next-intl/server'
import { Breadcrumb } from './breadcrumb'
import { MobileNav } from './mobile-nav'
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

  return (
    <TopbarFrame>
      <MobileNav groups={groups} />
      <div className="min-w-0 flex-1">
        <Breadcrumb groups={groups} />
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
