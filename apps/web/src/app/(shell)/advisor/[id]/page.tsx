import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { RequestView } from '@/features/advisor/request-view/request-view'
import { serverApi } from '@/shared/lib/api/server'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../../admin/admin-heading'
import { readableDivisions } from '../readable-divisions'

export default async function AdviceRequestPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, api, t] = await Promise.all([params, serverApi(), getTranslations('advisor.request')])
  const { data: request } = await api.GET('/api/v1/advisor/requests/{id}', { params: { path: { id } } })
  if (!request) notFound()
  const divisions = await readableDivisions(api)
  return (
    <main>
      <AdminHeading
        eyebrow={request.displayId}
        image={request.stage === 'presales' ? HERO.advisorPresales : HERO.advisorDetail}
        title={t(`title.${request.stage}`)}
        lead={t(`lead.${request.stage}`)}
        compact
      />
      <RequestView initial={request} divisions={divisions} />
    </main>
  )
}
