import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { CampaignForm } from '@/features/compliance/campaigns/campaign-form'
import { routes } from '@/shared/lib/routes'
import { Button, heroButtonClass } from '@/shared/ui/button'
import { HERO } from '@/shared/ui/hero-images'
import { AdminForbidden, AdminHeading } from '../../../admin/admin-heading'
import { campaignOptions } from '../campaign-options'

export default async function NewCampaignPage() {
  const [options, t] = await Promise.all([campaignOptions(), getTranslations('compliance.campaigns')])
  if (!options.canManage || options.manageable.length === 0)
    return <AdminForbidden message={t('form.noScope')} />
  return (
    <main>
      <AdminHeading
        eyebrow="CAMPAIGN"
        image={HERO.complianceCampaigns}
        compact
        title={t('form.createTitle')}
        lead={t('form.createLead')}
        action={
          <Button asChild variant="outline" className={heroButtonClass}>
            <Link href={routes.compliance.campaigns()}>
              <ArrowLeft aria-hidden strokeWidth={1.75} className="size-4" />
              {t('form.toList')}
            </Link>
          </Button>
        }
      />
      <div className="px-4 pt-2 pb-10 sm:px-6 lg:px-8">
        <CampaignForm templates={options.templates} divisions={options.manageable} />
      </div>
    </main>
  )
}
