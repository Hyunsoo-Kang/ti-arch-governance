import { getTranslations } from 'next-intl/server'
import { GapMap } from '@/features/advisor/knowledge-gaps/gap-map'
import { serverApi } from '@/shared/lib/api/server'
import { HERO } from '@/shared/ui/hero-images'
import { AdminForbidden, AdminHeading } from '../../admin/admin-heading'
import { getMe } from '../../me'

export default async function KnowledgeGapsPage() {
  const [me, api, t] = await Promise.all([getMe(), serverApi(), getTranslations('advisor.gaps')])
  if (!me.permissions.includes('advisor.gaps.read')) return <AdminForbidden message={t('forbidden')} />
  const { data } = await api.GET('/api/v1/divisions')
  const divisions = (data ?? []).map((d) => ({ code: d.code, name: d.name }))
  return (
    <main className="flex flex-col lg:min-h-[calc(100%-4rem)]">
      <AdminHeading eyebrow={t('eyebrow')} image={HERO.advisorGaps} title={t('title')} lead={t('lead')} />
      <div className="flex min-h-0 flex-1 flex-col px-4 pb-6 sm:px-6 lg:px-8">
        <GapMap
          divisions={divisions}
          canWritePrinciple={me.permissions.includes('principle.create')}
          canWriteAdr={me.permissions.includes('adr.create') || me.permissions.includes('adr.propose')}
        />
      </div>
    </main>
  )
}
