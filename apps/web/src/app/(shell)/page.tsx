import { Plus } from 'lucide-react'
import { aiEnabled } from './advisor/ai-status'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'
import { CompliancePanel, ComplianceSkeleton } from '@/features/dashboard/compliance-panel'
import { DecisionFeed, DecisionSkeleton } from '@/features/dashboard/decisions'
import { DeadlineSkeleton, DeadlineTimeline } from '@/features/dashboard/deadlines'
import { HealthBoard, HealthSkeleton } from '@/features/dashboard/health'
import {
  ActionsTile,
  FindingsTile,
  PendingTile,
  RateTile,
  SunsetTile,
  TileSkeleton,
  WorkTile,
} from '@/features/dashboard/kpi'
import { LiveClock } from '@/features/dashboard/live-clock'
import type { DivisionScope } from '@/features/dashboard/load'
import { OpsPanel, OpsSkeleton } from '@/features/dashboard/ops'
import { Panel, RowsSkeleton } from '@/features/dashboard/panel'
import { QueuePanel } from '@/features/dashboard/queue-panel'
import type { DashboardScope } from '@/features/dashboard/scope'
import { kstDay } from '@/features/dashboard/work-buckets'
import { getMe } from './me'

const DIVISIONS: readonly string[] = ['COMMON', 'FIN', 'AIR', 'LOG', 'MOB']
const DAY_MS = 86_400_000
const KST_OFFSET_MS = 9 * 3_600_000

/**
 * 홈 = 거버넌스 운영 콘솔. 하늘·비행기 머리 띠(인사·소속·KST 시각·바로 만들기) 위에 핵심 지표 6칸을 걸치고,
 * 둘째 줄 대기열 | 컴플라이언스+다가오는 기한, 셋째 줄 영역 상태판 | 결정 기록+(관리자) 운영 지표.
 * 줄마다 왼쪽이 오른쪽 기둥 높이에 맞춰 늘어나 빈 칸이 남지 않는다.
 * 위젯마다 Suspense로 따로 흘려보내 느린 API 하나가 화면 전체를 붙잡지 않는다.
 * 상단 부문 선택(?division=)이 모든 위젯에 같이 걸린다.
 */
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [me, t, tn, query, ai] = await Promise.all([
    getMe(),
    getTranslations(),
    getTranslations('nav'),
    searchParams,
    aiEnabled(),
  ])
  const raw = Array.isArray(query['division']) ? query['division'][0] : query['division']
  const division = (raw && DIVISIONS.includes(raw) ? raw : null) as DivisionScope
  // 서버 컴포넌트는 요청마다 한 번 그린다 — 기한·추이 계산의 기준 시각
  const now = Date.now()
  const scope: DashboardScope = { division, now }
  const since = new Date(kstDay(now) * DAY_MS - KST_OFFSET_MS).toISOString()
  const can = (p: string) => me.permissions.includes(p)
  const canUsers = can('users.manage')
  const canAudit = can('audit.read')
  const actions = [
    ...(ai ? [{ href: '/advisor/new', label: tn('advisorNew') }] : []),
    ...(can('principle.create') ? [{ href: '/principles/new', label: tn('newPrinciple') }] : []),
    ...(can('baseline.create') ? [{ href: '/baselines/new', label: tn('newBaseline') }] : []),
    ...(can('adr.create') || can('adr.propose') ? [{ href: '/adrs/new', label: tn('newAdr') }] : []),
    ...(can('review.create') ? [{ href: '/reviews/new', label: tn('newReview') }] : []),
    ...(can('compliance.campaign.manage')
      ? [{ href: '/compliance/campaigns?new=1', label: tn('newCampaign') }]
      : []),
  ]

  return (
    <main className="flex flex-col pb-8">
      <section
        data-page-hero
        aria-labelledby="home-title"
        className="relative isolate -mt-16 overflow-hidden bg-navy text-white"
      >
        <img
          src="/images/kv-sky.jpg"
          alt=""
          className="m-hero-in absolute inset-0 -z-20 size-full object-cover object-[72%_42%]"
        />
        {/* 왼쪽 글자 대비(흰 글자 AA): 진한 남색에서 비행기 쪽으로 걷힌다 */}
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-gradient-to-r from-navy/95 via-navy/70 to-navy/10 max-md:via-navy/80 max-md:to-navy/45"
        />
        {/* 오른쪽 아래(바로 만들기·시각) 뒤만 부드럽게 어둡게 — 상자 없이 밝은 동체 위 흰 글자 대비 확보 */}
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_55%_80%_at_88%_72%,rgb(5_20_105/0.78),transparent_70%)]"
        />
        <div
          aria-hidden
          className="absolute inset-x-0 top-0 -z-10 h-24 bg-gradient-to-b from-navy/60 to-transparent"
        />
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 -z-10 h-16 bg-gradient-to-b from-transparent to-background"
        />
        <div className="mx-auto flex w-full max-w-[1480px] flex-wrap items-end gap-x-6 gap-y-4 px-4 pt-24 pb-16 sm:px-6 lg:min-h-[260px] lg:px-8 lg:pb-20">
          <div className="w-full min-w-0 sm:w-auto sm:flex-1">
            <p className="flex items-center gap-2 font-mono text-[11px] font-bold tracking-[0.12em] text-cyan sm:tracking-[0.25em]">
              <span aria-hidden className="relative flex size-2">
                <span className="absolute inset-0 rounded-full bg-cyan opacity-60 motion-safe:animate-ping" />
                <span className="relative size-2 rounded-full bg-cyan" />
              </span>
              <span className="min-w-0 truncate">{t('home.dashboard.eyebrow')}</span>
              {division ? (
                <span className="rounded bg-white/15 px-1.5 py-0.5 tracking-normal text-white">
                  {t('home.dashboard.scope', { division })}
                </span>
              ) : null}
            </p>
            <h1 id="home-title" className="mt-2 text-2xl leading-tight font-black drop-shadow-sm sm:text-3xl">
              {t('home.welcome', { name: me.name })}
            </h1>
            <p className="mt-1.5 text-sm text-white/85">
              {[me.team.orgUnit.name, me.team.name, me.jobTitle].filter(Boolean).join(' · ')}
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            {actions.length > 0 ? (
              <nav aria-label={t('home.dashboard.quick')} className="flex flex-wrap gap-1.5">
                {actions.map((a) => (
                  <Link
                    key={a.href}
                    href={a.href}
                    className="inline-flex h-8 items-center gap-1 rounded-md bg-white/10 px-2.5 text-xs font-bold text-white drop-shadow-sm backdrop-blur-sm transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-cyan focus-visible:outline-none"
                  >
                    <Plus aria-hidden className="size-3.5" />
                    {a.label}
                  </Link>
                ))}
              </nav>
            ) : null}
            <LiveClock initial={now} zone="KST" onHero />
          </div>
        </div>
      </section>

      <div className="relative z-10 mx-auto -mt-10 flex w-full max-w-[1480px] flex-col gap-5 px-4 sm:px-6 lg:-mt-12 lg:px-8">
        {me.unassigned ? (
          <div role="status" className="rounded-xl border border-st-needs/30 bg-sky px-5 py-4 shadow-card">
            <p className="text-sm font-black text-brand">{t('home.noRoles')}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">{t('home.unassigned')}</p>
          </div>
        ) : null}

        <section aria-labelledby="kpi-title">
          <h2 id="kpi-title" className="sr-only">
            {t('home.dashboard.kpi.title')}
          </h2>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {[WorkTile, PendingTile, FindingsTile, RateTile, ActionsTile, SunsetTile].map((Tile, i) => (
              <li key={i}>
                <Suspense fallback={<TileSkeleton />}>
                  <Tile scope={scope} />
                </Suspense>
              </li>
            ))}
          </ul>
        </section>

        {/* 둘째 줄: 대기열은 오른쪽 기둥(컴플라이언스+기한) 높이에 맞춰 늘고 안에서 스크롤한다 */}
        <div className="grid grid-cols-1 items-stretch gap-5 xl:grid-cols-12">
          <Panel
            id="work-title"
            code="QUEUE"
            title={t('inbox.myWork')}
            lead={t('home.dashboard.queue.lead')}
            className="xl:col-span-8"
            bodyClassName="flex flex-col"
          >
            <Suspense fallback={<RowsSkeleton rows={5} />}>
              <QueuePanel scope={scope} />
            </Suspense>
          </Panel>

          <div className="flex min-w-0 flex-col gap-5 xl:col-span-4">
            <Panel
              id="cmp-title"
              code="CMP"
              title={t('home.dashboard.compliance.title')}
              link={{ href: '/compliance', label: t('home.dashboard.compliance.all') }}
            >
              <Suspense fallback={<ComplianceSkeleton />}>
                <CompliancePanel scope={scope} />
              </Suspense>
            </Panel>
            <Panel
              id="deadline-title"
              code="T-MINUS"
              title={t('home.dashboard.deadlines.title')}
              lead={t('home.dashboard.deadlines.lead')}
              className="flex-1"
            >
              <Suspense fallback={<DeadlineSkeleton />}>
                <DeadlineTimeline scope={scope} />
              </Suspense>
            </Panel>
          </div>
        </div>

        {/* 셋째 줄: 상태판은 오른쪽 기둥(결정 기록+운영) 높이에 맞춰 줄 간격을 고르게 편다 */}
        <div className="grid grid-cols-1 items-stretch gap-5 xl:grid-cols-12">
          <Panel
            id="health-title"
            code="HEALTH"
            title={t('landing.boardTitle')}
            lead={t('home.dashboard.health.lead')}
            className="xl:col-span-7"
            bodyClassName="flex flex-col"
          >
            <Suspense fallback={<HealthSkeleton />}>
              <HealthBoard scope={scope} />
            </Suspense>
          </Panel>

          <div className="flex min-w-0 flex-col gap-5 xl:col-span-5">
            <Panel
              id="decisions-title"
              code="LOG"
              title={t('home.decisions.title')}
              link={{ href: '/adrs/timeline', label: t('home.decisions.timeline') }}
              className="flex-1"
            >
              <Suspense fallback={<DecisionSkeleton />}>
                <DecisionFeed scope={scope} />
              </Suspense>
            </Panel>

            {canUsers || canAudit ? (
              <Panel id="ops-title" code="ADMIN" title={t('home.dashboard.ops.title')} bodyClassName="p-3">
                <Suspense fallback={<OpsSkeleton />}>
                  <OpsPanel canUsers={canUsers} canAudit={canAudit} since={since} />
                </Suspense>
              </Panel>
            ) : null}
          </div>
        </div>
      </div>
    </main>
  )
}
