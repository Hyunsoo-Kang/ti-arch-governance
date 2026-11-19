import { redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { LogoutButton } from '@/features/auth/logout-button'
import { serverApi } from '@/shared/lib/api/server'
import { FlapText } from '@/shared/ui/flap'
import { WordReveal } from '@/shared/ui/motion/word-reveal'

const AREAS = [
  { code: 'PRN', key: 'principles' },
  { code: 'BSL', key: 'baseline' },
  { code: 'ADR', key: 'adr' },
  { code: 'REV', key: 'review' },
  { code: 'CMP', key: 'compliance' },
] as const

export default async function HomePage() {
  const { data: me, response } = await (await serverApi()).GET('/api/v1/me')
  if (response.status === 401 || !me) redirect('/login')
  const t = await getTranslations()
  const roles = me.roles.map((r) =>
    [t(`role.${r.role}`), r.architectArea, r.division?.name].filter(Boolean).join(' · '),
  )

  return (
    <div className="min-h-dvh bg-background">
      <header className="bg-navy text-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-4">
            <img src="/logo-en-white.svg" alt="ASIANA IDT" className="h-auto w-32" />
            <span className="hidden h-4 w-px bg-white/30 sm:block" />
            <span className="hidden text-sm font-bold tracking-wide sm:block">{t('app.name')}</span>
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

      <section className="m-wipe-down relative isolate overflow-hidden bg-navy text-white">
        <img
          src="/images/kv-airport.jpg"
          alt=""
          className="absolute inset-0 -z-10 size-full object-cover object-[40%_55%]"
        />
        <div className="mx-auto max-w-6xl px-6 pt-24 lg:pt-36">
          <div
            className="m-row-expand max-w-xl bg-navy px-8 py-8 lg:rounded-t-2xl"
            style={{ ['--d' as string]: '250ms' }}
          >
            <p className="text-xs font-bold tracking-[0.3em] text-cyan">TI ARCHITECTURE GOVERNANCE</p>
            <h1 className="mt-3 text-3xl leading-tight font-black lg:text-4xl">
              <WordReveal text={t('home.welcome', { name: me.name })} delay={600} />
            </h1>
            <p className="mt-3 text-sm text-[#C2D5E8]">
              {[me.team.orgUnit.name, me.team.name, me.jobTitle].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>
      </section>

      <main className="mx-auto grid max-w-6xl gap-8 px-6 py-10">
        {me.unassigned ? (
          <div role="status" className="rounded-2xl bg-sky px-6 py-5">
            <p className="text-sm font-black text-brand">{t('home.noRoles')}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">{t('home.unassigned')}</p>
          </div>
        ) : null}

        <section
          aria-labelledby="board-title"
          className="overflow-hidden rounded-2xl bg-navy text-white shadow-card"
        >
          <div className="flex items-baseline gap-3 border-b border-white/10 px-6 py-5">
            <h2 id="board-title" className="text-xl font-black">
              {t('landing.boardTitle')}
            </h2>
            <span className="font-mono text-[11px] tracking-[0.35em] text-cyan">DEPARTURES</span>
          </div>
          <ul className="divide-y divide-white/10">
            {AREAS.map((area, i) => (
              <li key={area.code} className="flex items-center gap-5 px-6 py-4">
                <FlapText text={area.code} delay={700 + i * 160} />
                <span className="flex-1 text-[15px] font-bold text-[#E3EFFD]">
                  {t(`landing.areas.${area.key}`)}
                </span>
                <FlapText text="TBA" tone="dim" size="sm" delay={900 + i * 160} />
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  )
}
