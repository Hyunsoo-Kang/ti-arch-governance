import { getTranslations } from 'next-intl/server'
import { AssessmentList } from '@/features/compliance/assessment-list'
import { filtersFrom } from '@/features/compliance/dashboard/list-filters'
import { serverApi } from '@/shared/lib/api/server'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../../admin/admin-heading'

/** 컴플라이언스 평가 목록(006 FR-040) */
export default async function ComplianceAssessmentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const api = await serverApi()
  const [query, t, { data: campaigns }, { data: divisions }] = await Promise.all([
    searchParams,
    getTranslations('compliance.views.list'),
    api.GET('/api/v1/compliance/campaigns'),
    api.GET('/api/v1/divisions'),
  ])
  const name = typeof query['name'] === 'string' ? query['name'] : null
  return (
    <main className="flex flex-col lg:h-[calc(100%-4rem)]">
      <AdminHeading eyebrow={t('eyebrow')} image={HERO.complianceList} title={t('title')} lead={t('lead')} />
      <div className="flex min-h-0 flex-1 flex-col px-4 pb-6 sm:px-6 lg:px-8">
        <AssessmentList
          initial={filtersFrom(query)}
          campaigns={(campaigns ?? [])
            .filter((c) => c.status !== 'draft')
            .map((c) => ({ id: c.id, name: c.name }))}
          divisions={(divisions ?? []).map((d) => ({ code: d.code, name: d.name }))}
          systemName={name}
        />
      </div>
    </main>
  )
}
