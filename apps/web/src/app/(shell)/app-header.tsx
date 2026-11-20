import type { Schemas } from '@tig/api-client'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { LogoutButton } from '@/features/auth/logout-button'
import { NavLink } from './nav-link'

export async function AppHeader({ me }: { me: Schemas['MeDto'] }) {
  const t = await getTranslations()
  const roles = me.roles.map((r) =>
    [t(`role.${r.role}`), r.architectArea, r.division?.name].filter(Boolean).join(' · '),
  )
  const links = [
    { href: '/', label: t('nav.home'), exact: true },
    ...(me.permissions.includes('users.manage') ? [{ href: '/admin/users', label: t('nav.users') }] : []),
  ]

  return (
    <header className="bg-navy text-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3 sm:gap-6">
          <Link href="/" className="flex shrink-0 items-center gap-4">
            <img src="/logo-en-white.svg" alt="ASIANA IDT" className="h-auto w-24 sm:w-32" />
            <span className="hidden h-4 w-px bg-white/30 lg:block" />
            <span className="hidden text-sm font-bold tracking-wide lg:block">{t('app.name')}</span>
          </Link>
          {links.length > 1 ? (
            <nav aria-label={t('nav.main')} className="flex items-center gap-1">
              {links.map((link) => (
                <NavLink key={link.href} {...link} />
              ))}
            </nav>
          ) : null}
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-bold">{me.name}</p>
            <p className="text-xs text-[#A5BCD3]">
              {roles.length > 0 ? roles.join(', ') : t('home.noRoles')}
            </p>
          </div>
          <LogoutButton />
        </div>
      </div>
    </header>
  )
}
