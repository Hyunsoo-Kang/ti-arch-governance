import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { CampaignDetail } from '@/features/compliance/campaigns/campaign-detail'
import { serverApi } from '@/shared/lib/api/server'
import { HERO } from '@/shared/ui/hero-images'
import { AdminForbidden, AdminHeading } from '../../../admin/admin-heading'
import { campaignOptions } from '../campaign-options'

/** 회차 상세(T028): 대상 배정·시작·진행 */
export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, api, options, t] = await Promise.all([
    params,
    serverApi(),
    campaignOptions(),
    getTranslations('compliance.campaigns'),
  ])
  const { data: campaign, response } = await api.GET('/api/v1/compliance/campaigns/{id}', {
    params: { path: { id } },
  })
  if (response.status === 403) return <AdminForbidden message={t('detail.forbidden')} />
  if (!campaign) notFound()
  const divisionNames = campaign.divisionCodes
    .map((code) => options.divisions.find((d) => d.code === code)?.name ?? code)
    .join(' · ')
  return (
    <main>
      <AdminHeading
        eyebrow="CAMPAIGN"
        image={HERO.complianceCampaigns}
        title={campaign.name}
        lead={`${divisionNames} · ${t('dueOn', { date: campaign.dueOn.slice(0, 10) })}`}
      />
      <div className="px-4 pb-12 sm:px-6 lg:px-8">
        <CampaignDetail
          initial={campaign}
          divisions={options.divisions}
          manageable={options.manageable}
          templates={options.templates}
          isAdmin={options.isAdmin}
        />
      </div>
    </main>
  )
}
