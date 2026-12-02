import { getTranslations } from 'next-intl/server'
import { NewProjectButton } from '@/features/projects/project-actions'
import { projectFiltersFrom } from '@/features/projects/project-filters'
import { ProjectList } from '@/features/projects/project-list'
import { serverApi } from '@/shared/lib/api/server'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../admin/admin-heading'
import { getMe } from '../me'
import { manageableDivisions } from './manageable'

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [query, t, me, api] = await Promise.all([
    searchParams,
    getTranslations('projects'),
    getMe(),
    serverApi(),
  ])
  const { data: divisions } = await api.GET('/api/v1/divisions')
  const all = (divisions ?? []).map((d) => ({ code: d.code, name: d.name }))
  const manageable = manageableDivisions(me, all)
  return (
    <main className="flex flex-col lg:h-[calc(100%-4rem)]">
      <AdminHeading
        eyebrow={t('eyebrow')}
        image={HERO.projects}
        title={t('title')}
        lead={t('lead')}
        action={manageable.length > 0 ? <NewProjectButton divisions={manageable} /> : null}
      />
      <div className="flex min-h-0 flex-1 flex-col px-4 pb-6 sm:px-6 lg:px-8">
        <ProjectList initial={projectFiltersFrom(query)} divisions={all} />
      </div>
    </main>
  )
}
