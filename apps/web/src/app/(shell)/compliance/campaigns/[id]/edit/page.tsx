import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { CampaignForm } from '@/features/compliance/campaigns/campaign-form'
import { templateChoicesFor } from '@/features/compliance/campaigns/template-options'
import { serverApi } from '@/shared/lib/api/server'
import { routes } from '@/shared/lib/routes'
import { Button, heroButtonClass } from '@/shared/ui/button'
import { HERO } from '@/shared/ui/hero-images'
import { AdminForbidden, AdminHeading } from '../../../../admin/admin-heading'
import { campaignOptions } from '../../campaign-options'

export default async function EditCampaignPage({ params }: { params: Promise<{ id: string }> }) {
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
  if (!campaign.canManage || campaign.status === 'closed')
    return <AdminForbidden message={t('form.noScope')} />
  return (
    <main>
      <AdminHeading
        eyebrow="CAMPAIGN"
        image={HERO.complianceCampaigns}
        compact
        wrapTitle
        title={t('form.editTitle')}
        lead={campaign.name}
        action={
          <Button asChild variant="outline" className={heroButtonClass}>
            <Link href={routes.compliance.campaign(campaign.id)}>
              <ArrowLeft aria-hidden strokeWidth={1.75} className="size-4" />
              {t('form.toDetail')}
            </Link>
          </Button>
        }
      />
      <div className="px-4 pt-2 pb-10 sm:px-6 lg:px-8">
        <CampaignForm
          campaign={campaign}
          templates={templateChoicesFor(options.templates, campaign.template)}
          divisions={options.manageable}
        />
      </div>
    </main>
  )
}
