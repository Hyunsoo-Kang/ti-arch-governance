import { getTranslations } from 'next-intl/server'
import { RequestForm } from '@/features/advisor/request-form'
import { serverApi } from '@/shared/lib/api/server'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../../admin/admin-heading'
import { readableDivisions } from '../readable-divisions'

export default async function NewAdvicePage() {
  const [t, api] = await Promise.all([getTranslations('advisor.new'), serverApi()])
  const divisions = await readableDivisions(api)
  return (
    <main>
      <AdminHeading eyebrow={t('eyebrow')} image={HERO.advisorNew} title={t('title')} lead={t('lead')} />
      <div className="mx-auto w-full max-w-4xl px-4 pb-12 sm:px-6 lg:px-8">
        <RequestForm divisions={divisions} />
      </div>
    </main>
  )
}
