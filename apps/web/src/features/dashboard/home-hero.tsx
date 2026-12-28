import { Plus } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { LiveClock } from './live-clock'
import type { QuickAction } from './quick-actions'
import type { DivisionScope } from './scope'

export async function HomeHero({
  name,
  affiliation,
  division,
  now,
  actions,
}: {
  name: string
  affiliation: string
  division: DivisionScope
  now: number
  actions: QuickAction[]
}) {
  const [t, tn] = await Promise.all([getTranslations('home'), getTranslations('nav')])
  return (
    <section
      data-page-hero
      aria-labelledby="home-title"
      className="relative isolate -mt-16 overflow-hidden bg-hero text-white"
    >
      <img
        src="/images/kv-sky.jpg"
        alt=""
        className="m-hero-in absolute inset-0 -z-20 size-full object-cover object-[72%_42%]"
      />
      {/* 왼쪽 글자 대비(흰 글자 AA): 짙은 막이 비행기 쪽으로 걷힌다 */}
      <div aria-hidden className="hero-scrim absolute inset-0 -z-10" />
      {/* 오른쪽 아래(바로 만들기·시각) 뒤만 부드럽게 어둡게 — 상자 없이 밝은 동체 위 흰 글자 대비 확보 */}
      <div aria-hidden className="hero-scrim-corner absolute inset-0 -z-10" />
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-24 bg-gradient-to-b from-hero/50 to-transparent"
      />
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 -z-10 h-16 bg-gradient-to-b from-transparent to-background"
      />
      <div className="flex w-full flex-wrap items-end gap-x-6 gap-y-4 px-4 pt-24 pb-16 sm:px-6 lg:min-h-[260px] lg:px-8 lg:pb-20">
        <div className="w-full min-w-0 sm:w-auto sm:flex-1">
          <p className="flex items-center gap-2 font-mono text-[11px] font-bold tracking-[0.12em] text-cyan sm:tracking-[0.25em]">
            <span aria-hidden className="relative flex size-2">
              <span className="absolute inset-0 rounded-full bg-cyan opacity-60 motion-safe:animate-ping" />
              <span className="relative size-2 rounded-full bg-cyan" />
            </span>
            <span className="min-w-0 truncate">{t('dashboard.eyebrow')}</span>
            {division ? (
              <span className="rounded bg-white/15 px-1.5 py-0.5 tracking-normal text-white">
                {t('dashboard.scope', { division })}
              </span>
            ) : null}
          </p>
          <h1 id="home-title" className="mt-2 text-2xl leading-tight font-black drop-shadow-sm sm:text-3xl">
            {t('welcome', { name })}
          </h1>
          <p className="mt-1.5 text-sm text-white/85">{affiliation}</p>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          {actions.length > 0 ? (
            <nav aria-label={t('dashboard.quick')} className="flex flex-wrap gap-1.5">
              {actions.map((a) => (
                <Link
                  key={a.href}
                  href={a.href}
                  className="inline-flex h-8 items-center gap-1 rounded-md bg-hero/45 px-2.5 text-xs font-bold text-white drop-shadow-sm backdrop-blur-sm transition-colors hover:bg-hero/65 focus-visible:ring-2 focus-visible:ring-cyan focus-visible:outline-none"
                >
                  <Plus aria-hidden className="size-3.5" />
                  {tn(a.label)}
                </Link>
              ))}
            </nav>
          ) : null}
          <LiveClock initial={now} zone="KST" onHero />
        </div>
      </div>
    </section>
  )
}
