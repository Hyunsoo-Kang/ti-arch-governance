import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { AdminAiTabs } from '@/features/advisor/admin-ai-tabs'
import { serverApi } from '@/shared/lib/api/server'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../admin-heading'

export default async function AdminAiPage() {
  const [api, t] = await Promise.all([serverApi(), getTranslations('advisor.settings')])
  const { data: settings } = await api.GET('/api/v1/admin/ai/settings')
  if (!settings) notFound()
  return (
    <main>
      <AdminHeading eyebrow={t('eyebrow')} image={HERO.adminAi} title={t('title')} lead={t('lead')} />
      <div className="px-4 pb-12 sm:px-6 lg:px-8">
        <AdminAiTabs settings={settings} />
      </div>
    </main>
  )
}
