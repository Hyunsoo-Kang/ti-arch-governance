import { getTranslations } from 'next-intl/server'
import { ArrowRight, CheckCircle2, History } from 'lucide-react'
import Link from 'next/link'
import { Suspense } from 'react'
import { WorkItemList } from '@/features/inbox/work-item-list'
import { FlapText } from '@/shared/ui/flap'
import { WordReveal } from '@/shared/ui/motion/word-reveal'
import { formatRelative } from '@/shared/lib/datetime'
import { serverApi } from '@/shared/lib/api/server'
import { Skeleton } from '@/shared/ui/skeleton'
import { getMe } from './me'

const AREAS: readonly { code: string; key: string; href?: string }[] = [
  { code: 'PRN', key: 'principles', href: '/principles' },
  { code: 'BSL', key: 'baseline', href: '/baselines' },
  { code: 'ADR', key: 'adr', href: '/adrs' },
  { code: 'REV', key: 'review' },
  { code: 'CMP', key: 'compliance' },
]

export default async function HomePage() {
  const [me, t] = await Promise.all([getMe(), getTranslations()])

  return (
    <>
      <section data-page-hero className="relative isolate -mt-16 overflow-hidden text-white">
        <img
          src="/images/kv-sky.jpg"
          alt=""
          className="m-hero-in absolute inset-0 -z-20 size-full object-cover object-[72%_42%]"
        />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-gradient-to-r from-navy/75 via-navy/25 to-transparent"
        />
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 -z-10 h-36 bg-gradient-to-b from-navy/60 to-transparent"
        />
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-b from-transparent to-background"
        />
        <div className="mx-auto max-w-6xl px-4 pt-32 pb-36 sm:px-6 lg:pt-40 lg:pb-44">
          <p className="m-wipe-right text-xs font-bold tracking-[0.3em] text-cyan">{t('landing.eyebrow')}</p>
          <h1 className="mt-3 text-3xl leading-tight font-black drop-shadow-sm lg:text-5xl">
            <WordReveal text={t('home.welcome', { name: me.name })} delay={300} />
          </h1>
          <p className="mt-4 text-sm text-white/85 lg:text-base">
            {[me.team.orgUnit.name, me.team.name, me.jobTitle].filter(Boolean).join(' · ')}
          </p>
        </div>
      </section>

      <main className="relative mx-auto -mt-24 grid max-w-6xl gap-8 px-4 pb-12 sm:px-6 lg:-mt-28">
        {me.unassigned ? (
          <div role="status" className="rounded-2xl bg-sky px-6 py-5">
            <p className="text-sm font-black text-brand">{t('home.noRoles')}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">{t('home.unassigned')}</p>
          </div>
        ) : null}

        <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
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
                <li key={area.code} className="relative flex items-center gap-5 px-6 py-4">
                  <FlapText text={area.code} delay={700 + i * 160} />
                  {area.href ? (
                    <Link
                      href={area.href}
                      className="flex-1 text-[15px] font-bold text-[#E3EFFD] after:absolute after:inset-0 hover:text-white focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-cyan"
                    >
                      {t(`landing.areas.${area.key}`)}
                    </Link>
                  ) : (
                    <span className="flex-1 text-[15px] font-bold text-[#E3EFFD]">
                      {t(`landing.areas.${area.key}`)}
                    </span>
                  )}
                  <FlapText
                    text={area.href ? 'OPEN' : 'TBA'}
                    tone={area.href ? undefined : 'dim'}
                    size="sm"
                    delay={900 + i * 160}
                  />
                </li>
              ))}
            </ul>
          </section>
          {/* 안내판과 같은 높이: 할 일이 많으면 상자 안에서 스크롤, 적거나 없어도 크기가 그대로다 */}
          <section
            aria-labelledby="work-title"
            className="relative flex min-h-[22rem] flex-col rounded-2xl border bg-surface/90 shadow-card backdrop-blur lg:min-h-0"
          >
            <h2 id="work-title" className="px-5 pt-5 pb-3 text-base font-black text-brand">
              {t('inbox.myWork')}
            </h2>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 lg:absolute lg:inset-x-0 lg:top-14 lg:bottom-0">
              <Suspense fallback={<WorkSkeleton />}>
                <WorkItemList />
              </Suspense>
            </div>
          </section>
        </div>

        <section aria-labelledby="decisions-title" className="rounded-2xl border bg-surface p-5 shadow-card">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <h2 id="decisions-title" className="text-base font-black text-brand">
              {t('home.decisions.title')}
            </h2>
            <span className="ml-auto flex gap-2">
              <Link
                href="/adrs/timeline"
                className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-background px-3 text-xs font-bold text-link hover:border-primary"
              >
                <History aria-hidden className="size-3.5" />
                {t('home.decisions.timeline')}
              </Link>
              <Link
                href="/adrs"
                className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-background px-3 text-xs font-bold text-link hover:border-primary"
              >
                {t('home.decisions.all')}
                <ArrowRight aria-hidden className="size-3.5" />
              </Link>
            </span>
          </div>
          <Suspense fallback={<DecisionsSkeleton />}>
            <RecentDecisions />
          </Suspense>
        </section>
      </main>
    </>
  )
}

/** 최근 승인된 결정(004 T065). 인사말·할 일이 먼저 뜨도록 따로 흘려보낸다 */
async function RecentDecisions() {
  const [t, api] = await Promise.all([getTranslations(), serverApi()])
  const { data } = await api.GET('/api/v1/adrs', { params: { query: { status: 'approved', limit: 5 } } })
  const decisions = data?.items ?? []
  if (decisions.length === 0)
    return (
      <p className="rounded-xl border border-dashed bg-background px-4 py-6 text-center text-sm text-muted">
        {t('home.decisions.empty')}
      </p>
    )
  return (
    <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
      {decisions.map((adr) => (
        <li key={adr.code}>
          <Link
            href={`/adrs/${adr.code}`}
            className="flex h-full flex-col gap-1.5 rounded-xl border bg-background p-4 transition-colors hover:border-primary"
          >
            <span className="flex items-center gap-2 text-xs">
              <CheckCircle2 aria-hidden className="size-3.5 text-st-accepted" />
              <span className="font-mono font-bold text-muted">{adr.code}</span>
              <span className="ml-auto text-muted">{formatRelative(adr.updatedAt)}</span>
            </span>
            <span className="line-clamp-2 text-sm font-bold">{adr.title}</span>
            {adr.decision ? (
              <span className="truncate text-xs text-muted">
                {t('home.decisions.chosen', { name: adr.decision })}
              </span>
            ) : null}
          </Link>
        </li>
      ))}
    </ul>
  )
}

function DecisionsSkeleton() {
  return (
    <ul aria-hidden className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <li key={i} className="flex flex-col gap-2 rounded-xl border bg-background p-4">
          <Skeleton className="h-3 w-[96px]" />
          <Skeleton className={i % 2 ? 'h-3.5 w-[180px]' : 'h-3.5 w-[220px]'} />
          <Skeleton className="h-2.5 w-[120px] opacity-60" />
        </li>
      ))}
    </ul>
  )
}

function WorkSkeleton() {
  return (
    <ul aria-hidden className="grid gap-2">
      {[0, 1, 2].map((i) => (
        <li key={i} className="flex items-center gap-3 rounded-2xl border bg-background p-3">
          <Skeleton className="size-9 shrink-0 rounded-xl" />
          <span className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-2.5 w-[64px] opacity-60" />
            <Skeleton className={i % 2 ? 'h-3 w-[150px]' : 'h-3 w-[200px]'} />
          </span>
        </li>
      ))}
    </ul>
  )
}
