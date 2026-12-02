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
import { cn } from '@/shared/lib/cn'
import { getMe } from './me'

const DIVISIONS: readonly string[] = ['COMMON', 'FIN', 'AIR', 'LOG', 'MOB']
const DAY_MS = 86_400_000
const KST_OFFSET_MS = 9 * 3_600_000

/**
 * 홈 = 거버넌스 운영 콘솔. 머리줄(인사·소속·KST 시각·바로 만들기), 핵심 지표 6칸,
 * 작업 대기열, 컴플라이언스 요약, 영역 상태판, 다가오는 기한, 결정 기록, (관리자) 운영 지표.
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
    <main className="mx-auto flex w-full max-w-[1480px] flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8">
      <header className="relative flex flex-wrap items-end gap-x-6 gap-y-4 overflow-hidden rounded-xl border bg-surface px-5 py-4 shadow-card">
        <span aria-hidden className="m-dash-flow absolute inset-x-0 bottom-0 h-0.5 text-primary/40" />
        <div className="w-full min-w-0 sm:w-auto sm:flex-1">
          <p className="flex items-center gap-2 font-mono text-[11px] font-bold tracking-[0.12em] text-muted sm:tracking-[0.25em]">
            <span aria-hidden className="relative flex size-2">
              <span className="absolute inset-0 rounded-full bg-st-accepted opacity-60 motion-safe:animate-ping" />
              <span className="relative size-2 rounded-full bg-st-accepted" />
            </span>
            <span className="min-w-0 truncate">{t('home.dashboard.eyebrow')}</span>
            {division ? (
              <span className="rounded bg-surface-2 px-1.5 py-0.5 tracking-normal text-foreground">
                {t('home.dashboard.scope', { division })}
              </span>
            ) : null}
          </p>
          <h1 className="mt-1.5 text-xl leading-tight font-black text-brand sm:text-2xl">
            {t('home.welcome', { name: me.name })}
          </h1>
          <p className="mt-1 text-sm text-muted">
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
                  className="inline-flex h-8 items-center gap-1 rounded-md border bg-background px-2.5 text-xs font-bold text-foreground transition-colors hover:border-primary hover:text-link"
                >
                  <Plus aria-hidden className="size-3.5" />
                  {a.label}
                </Link>
              ))}
            </nav>
          ) : null}
          <LiveClock initial={now} zone="KST" />
        </div>
      </header>

      {me.unassigned ? (
        <div role="status" className="rounded-xl border border-st-needs/30 bg-sky px-5 py-4">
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

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Panel
          id="work-title"
          code="QUEUE"
          title={t('inbox.myWork')}
          lead={t('home.dashboard.queue.lead')}
          className="xl:col-span-8"
        >
          <Suspense fallback={<RowsSkeleton rows={5} />}>
            <QueuePanel scope={scope} />
          </Suspense>
        </Panel>

        <Panel
          id="cmp-title"
          code="CMP"
          title={t('home.dashboard.compliance.title')}
          link={{ href: '/compliance', label: t('home.dashboard.compliance.all') }}
          className="xl:col-span-4"
        >
          <Suspense fallback={<ComplianceSkeleton />}>
            <CompliancePanel scope={scope} />
          </Suspense>
        </Panel>

        <Panel
          id="health-title"
          code="HEALTH"
          title={t('landing.boardTitle')}
          lead={t('home.dashboard.health.lead')}
          className="xl:col-span-7"
        >
          <Suspense fallback={<HealthSkeleton />}>
            <HealthBoard scope={scope} />
          </Suspense>
        </Panel>

        <Panel
          id="deadline-title"
          code="T-MINUS"
          title={t('home.dashboard.deadlines.title')}
          lead={t('home.dashboard.deadlines.lead')}
          className="xl:col-span-5"
        >
          <Suspense fallback={<DeadlineSkeleton />}>
            <DeadlineTimeline scope={scope} />
          </Suspense>
        </Panel>

        <Panel
          id="decisions-title"
          code="LOG"
          title={t('home.decisions.title')}
          link={{ href: '/adrs/timeline', label: t('home.decisions.timeline') }}
          className={cn(canUsers || canAudit ? 'xl:col-span-8' : 'xl:col-span-12')}
        >
          <Suspense fallback={<DecisionSkeleton />}>
            <DecisionFeed scope={scope} />
          </Suspense>
        </Panel>

        {canUsers || canAudit ? (
          <Panel id="ops-title" code="ADMIN" title={t('home.dashboard.ops.title')} className="xl:col-span-4">
            <Suspense fallback={<OpsSkeleton />}>
              <OpsPanel canUsers={canUsers} canAudit={canAudit} since={since} />
            </Suspense>
          </Panel>
        ) : null}
      </div>
    </main>
  )
}
