import { ListChecks } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { Suspense } from 'react'
import { DashboardToolbar } from '@/features/compliance/dashboard/dashboard-toolbar'
import { DashboardView } from '@/features/compliance/dashboard/dashboard-view'
import { DashboardSkeleton } from '@/features/compliance/dashboard/dashboard-skeleton'
import { serverApi } from '@/shared/lib/api/server'
import { Button } from '@/shared/ui/button'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../admin/admin-heading'
import { kstToday } from '@/shared/lib/datetime'
import { paramReader } from '@/shared/lib/search-params'
import { routes } from '@/shared/lib/routes'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DAY = /^\d{4}-\d{2}-\d{2}$/

export default async function ComplianceDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const api = await serverApi()
  const [query, t, { data: campaigns }, { data: divisions }] = await Promise.all([
    searchParams,
    getTranslations('compliance.views.dashboard'),
    api.GET('/api/v1/compliance/campaigns'),
    api.GET('/api/v1/divisions'),
  ])
  const one = paramReader(query)
  const rawCampaign = one('campaignId')
  const campaignId = rawCampaign === 'adhoc' || (rawCampaign && UUID.test(rawCampaign)) ? rawCampaign : 'all'
  const from = campaignId === 'adhoc' && DAY.test(one('from') ?? '') ? (one('from') ?? '') : ''
  const to = campaignId === 'adhoc' && DAY.test(one('to') ?? '') ? (one('to') ?? '') : ''
  const division = (divisions ?? []).some((d) => d.code === one('division'))
    ? (one('division') ?? 'all')
    : 'all'
  const scope = { campaignId, division, from, to }
  const visibleCampaigns = (campaigns ?? []).filter((c) => c.status !== 'draft')

  return (
    <main className="pb-16">
      <AdminHeading
        eyebrow={t('eyebrow')}
        image={HERO.compliance}
        title={t('title')}
        lead={t('lead')}
        action={
          <Button asChild className="rounded-full">
            <Link href={routes.compliance.assessments()}>
              <ListChecks aria-hidden strokeWidth={2} className="size-4" />
              {t('toList')}
            </Link>
          </Button>
        }
      />
      <div className="flex flex-col gap-6 px-4 sm:px-6 lg:px-8">
        <DashboardToolbar
          scope={scope}
          campaigns={visibleCampaigns.map((c) => ({ id: c.id, name: c.name }))}
          divisions={(divisions ?? []).map((d) => ({ code: d.code, name: d.name }))}
        />
        <Suspense key={JSON.stringify(scope)} fallback={<DashboardSkeleton />}>
          <DashboardData
            scope={scope}
            divisionNames={Object.fromEntries((divisions ?? []).map((d) => [d.code, d.name]))}
          />
        </Suspense>
      </div>
    </main>
  )
}

async function DashboardData({
  scope,
  divisionNames,
}: {
  scope: { campaignId: string; division: string; from: string; to: string }
  divisionNames: Record<string, string>
}) {
  const api = await serverApi()
  const { data, error } = await api.GET('/api/v1/compliance/dashboard', {
    params: {
      query: {
        ...(scope.campaignId !== 'all' ? { campaignId: scope.campaignId } : {}),
        ...(scope.campaignId === 'adhoc' && scope.from ? { from: scope.from } : {}),
        ...(scope.campaignId === 'adhoc' && scope.to ? { to: scope.to } : {}),
        ...(scope.division !== 'all' ? { division: scope.division } : {}),
      },
    },
  })
  if (!data) throw new Error(error.detail ?? 'dashboard')
  // 서버 컴포넌트는 요청마다 한 번 그린다 — 남은 날 계산의 기준(KST 오늘)
  const today = kstToday()
  return <DashboardView data={data} scope={scope} divisionNames={divisionNames} today={today} />
}
