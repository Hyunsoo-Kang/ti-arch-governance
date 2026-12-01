import { getTranslations } from 'next-intl/server'
import { campaignFiltersFrom } from '@/features/compliance/campaigns/campaign-filters'
import { CampaignList } from '@/features/compliance/campaigns/campaign-list'
import { NewCampaignButton } from '@/features/compliance/campaigns/new-campaign-button'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../../admin/admin-heading'
import { campaignOptions } from './campaign-options'

export default async function CampaignsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [options, query, t] = await Promise.all([
    campaignOptions(),
    searchParams,
    getTranslations('compliance.campaigns'),
  ])
  return (
    <main className="flex flex-col lg:h-[calc(100%-4rem)]">
      <AdminHeading
        eyebrow={t('eyebrow')}
        image={HERO.complianceCampaigns}
        title={t('title')}
        lead={t('lead')}
        action={
          options.canManage && options.manageable.length > 0 ? (
            <NewCampaignButton templates={options.templates} divisions={options.manageable} />
          ) : null
        }
      />
      <div className="flex min-h-0 flex-1 flex-col px-4 pb-6 sm:px-6 lg:px-8">
        <CampaignList initial={campaignFiltersFrom(query)} divisions={options.divisions} />
      </div>
    </main>
  )
}
