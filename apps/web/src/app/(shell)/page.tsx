import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'
import { CompliancePanel, ComplianceSkeleton } from '@/features/dashboard/compliance-panel'
import { DecisionFeed, DecisionSkeleton } from '@/features/dashboard/decisions'
import { DeadlineSkeleton, DeadlineTimeline } from '@/features/dashboard/deadlines'
import { HealthBoard, HealthSkeleton } from '@/features/dashboard/health'
import { HomeHero } from '@/features/dashboard/home-hero'
import { KpiStrip } from '@/features/dashboard/kpi'
import { OpsPanel, OpsSkeleton } from '@/features/dashboard/ops'
import { Panel, RowsSkeleton } from '@/features/dashboard/panel'
import { QueuePanel } from '@/features/dashboard/queue-panel'
import { quickActions } from '@/features/dashboard/quick-actions'
import { type DashboardScope, divisionScopeFrom } from '@/features/dashboard/scope'
import { kstMidnight } from '@/shared/lib/datetime'
import { routes } from '@/shared/lib/routes'
import { firstParam } from '@/shared/lib/search-params'
import { aiEnabled } from './advisor/ai-status'
import { getMe } from './me'

/** 위젯마다 Suspense로 따로 흘려보내 느린 API 하나가 화면 전체를 붙잡지 않는다 */
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [me, t, query, ai] = await Promise.all([getMe(), getTranslations(), searchParams, aiEnabled()])
  const division = divisionScopeFrom(firstParam(query['division']))
  // 서버 컴포넌트는 요청마다 한 번 그린다 — 기한·추이 계산의 기준 시각
  const now = Date.now()
  const scope: DashboardScope = { division, now }
  const since = new Date(kstMidnight(now)).toISOString()
  const canUsers = me.permissions.includes('users.manage')
  const canAudit = me.permissions.includes('audit.read')

  return (
    <main className="flex flex-col pb-8">
      <HomeHero
        name={me.name}
        affiliation={[me.team.orgUnit.name, me.team.name, me.jobTitle].filter(Boolean).join(' · ')}
        division={division}
        now={now}
        actions={quickActions(me.permissions, ai)}
      />

      <div className="relative z-10 mx-auto -mt-10 flex w-full max-w-[1480px] flex-col gap-5 px-4 sm:px-6 lg:-mt-12 lg:px-8">
        {me.unassigned ? (
          <div role="status" className="rounded-xl border border-st-needs/30 bg-sky px-5 py-4 shadow-card">
            <p className="text-sm font-black text-brand">{t('home.noRoles')}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">{t('home.unassigned')}</p>
          </div>
        ) : null}

        <KpiStrip scope={scope} />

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
            <Suspense fallback={<RowsSkeleton />}>
              <QueuePanel scope={scope} />
            </Suspense>
          </Panel>

          <div className="flex min-w-0 flex-col gap-5 xl:col-span-4">
            <Panel
              id="cmp-title"
              code="CMP"
              title={t('home.dashboard.compliance.title')}
              link={{ href: routes.compliance.dashboard(), label: t('home.dashboard.compliance.all') }}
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
              link={{ href: routes.adrs.timeline(), label: t('home.decisions.timeline') }}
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
