import { getTranslations } from 'next-intl/server'
import { ProposalShelf } from '@/features/proposals/proposal-shelf'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../admin/admin-heading'

export default async function ProposalsPage() {
  const t = await getTranslations('proposals.shelf')
  return (
    <main className="flex flex-col lg:min-h-[calc(100%-4rem)]">
      <AdminHeading eyebrow={t('eyebrow')} image={HERO.proposals} title={t('title')} lead={t('lead')} />
      <div className="flex flex-1 flex-col px-4 pb-16 sm:px-6 lg:px-8">
        <ProposalShelf />
      </div>
    </main>
  )
}
