import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { EditProjectButton } from '@/features/projects/project-actions'
import { ProjectDetail } from '@/features/projects/project-detail'
import { serverApi } from '@/shared/lib/api/server'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../../admin/admin-heading'
import { getMe } from '../../me'
import { manageableDivisions } from '../manageable'

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, api, me, t] = await Promise.all([params, serverApi(), getMe(), getTranslations('projects')])
  const { data: project } = await api.GET('/api/v1/projects/{id}', { params: { path: { id } } })
  if (!project) notFound()
  const { data: divisions } = await api.GET('/api/v1/divisions')
  const manageable = manageableDivisions(
    me,
    (divisions ?? []).map((d) => ({ code: d.code, name: d.name })),
  )
  const canEdit = manageable.some((d) => d.code === project.division)
  return (
    <main>
      <AdminHeading
        eyebrow={`${project.divisionName} / ${project.code}`}
        image={HERO.projectDetail}
        title={project.name}
        lead={t('detail.lead', { n: project.systems.length })}
        action={canEdit ? <EditProjectButton project={project} divisions={manageable} /> : null}
      />
      <ProjectDetail project={project} />
    </main>
  )
}
