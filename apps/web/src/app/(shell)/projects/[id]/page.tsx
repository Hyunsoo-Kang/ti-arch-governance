import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { EditProjectButton } from '@/features/projects/project-actions'
import { ProjectDetail } from '@/features/projects/detail/project-detail'
import { ProjectStatusButton } from '@/features/projects/detail/status-dialog'
import { serverApi } from '@/shared/lib/api/server'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../../admin/admin-heading'
import { getMe } from '../../me'
import { manageableDivisions } from '../manageable'

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, api, me, t] = await Promise.all([params, serverApi(), getMe(), getTranslations('projects')])
  const [{ data: overview }, { data: divisions }] = await Promise.all([
    api.GET('/api/v1/projects/{id}/overview', { params: { path: { id } } }),
    api.GET('/api/v1/divisions'),
  ])
  if (!overview) notFound()
  const { project } = overview
  const manageable = manageableDivisions(
    me,
    (divisions ?? []).map((d) => ({ code: d.code, name: d.name })),
  )
  const canEdit = manageable.some((d) => d.code === project.division)
  const inDivision = me.roles.some((r) => r.division?.code === project.division)
  const canCreateAdr =
    inDivision && (me.permissions.includes('adr.create') || me.permissions.includes('adr.propose'))
  const canCreateReview = inDivision && me.permissions.includes('review.create')
  return (
    <main>
      <AdminHeading
        eyebrow={`${project.divisionName} / ${project.code}`}
        image={HERO.projectDetail}
        compact
        wrapTitle
        title={project.name}
        lead={t('detail.lead', {
          phase: t(`phase.${project.phase}`),
          n: project.systems.length,
        })}
        action={
          canEdit ? (
            <div className="flex flex-wrap gap-2">
              <EditProjectButton project={project} divisions={manageable} />
              <ProjectStatusButton project={project} />
            </div>
          ) : null
        }
      />
      <ProjectDetail overview={overview} canCreateAdr={canCreateAdr} canCreateReview={canCreateReview} />
    </main>
  )
}
