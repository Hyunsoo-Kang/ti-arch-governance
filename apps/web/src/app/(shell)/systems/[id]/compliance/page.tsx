import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { AdhocAssessmentButton } from '@/features/compliance/adhoc-assessment-button'
import { SystemComplianceView, SystemTabs } from '@/features/compliance/system-compliance'
import { serverApi } from '@/shared/lib/api/server'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../../../admin/admin-heading'
import { getMe } from '../../../me'

/** 시스템 컴플라이언스 탭(006 FR-044): 회차별 추이·진행 중 평가·유효 예외·열린 시정 조치 */
export default async function SystemCompliancePage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, t, api, me] = await Promise.all([
    params,
    getTranslations('compliance.views.system'),
    serverApi(),
    getMe(),
  ])
  const { data, response } = await api.GET('/api/v1/systems/{systemId}/compliance', {
    params: { path: { systemId: id } },
  })
  if (!data) {
    if (response.status === 404 || response.status === 400) notFound()
    throw new Error(`system compliance ${response.status}`)
  }
  const systemName = data.system.name
  const division = data.system.division
  // 수시 평가는 그 시스템 부문의 아키텍트만(FR-008). 최종 판단은 서버
  const canCreate =
    me.permissions.includes('compliance.adhoc') &&
    me.roles.some((r) => r.role === 'architect' && r.division?.code === division)
  const today = new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10)

  return (
    <main>
      <AdminHeading
        eyebrow={t('eyebrow')}
        image={HERO.systemCompliance}
        title={systemName}
        lead={t('lead')}
        action={<AdhocAssessmentButton systemId={id} canCreate={canCreate} />}
      />
      <div className="flex flex-col gap-8 px-4 pb-16 sm:px-6 lg:px-8">
        <SystemTabs systemId={id} active="compliance" name={systemName} />
        <SystemComplianceView systemId={id} data={data} today={today} />
      </div>
    </main>
  )
}
