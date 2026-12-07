import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { ProjectForm } from '@/features/projects/form/project-form'
import { serverApi } from '@/shared/lib/api/server'
import { routes } from '@/shared/lib/routes'
import { Button, heroButtonClass } from '@/shared/ui/button'
import { HERO } from '@/shared/ui/hero-images'
import { AdminForbidden, AdminHeading } from '../../../admin/admin-heading'
import { getMe } from '../../../me'
import { manageableDivisions } from '../../manageable'

export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, tf, me, api] = await Promise.all([
    params,
    getTranslations('projects.form'),
    getMe(),
    serverApi(),
  ])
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
  if (!manageable.some((d) => d.code === project.division)) return <AdminForbidden message={tf('noScope')} />
  return (
    <main>
      <AdminHeading
        eyebrow={`${project.divisionName} / ${project.code}`}
        image={HERO.projectDetail}
        compact
        wrapTitle
        title={tf('editTitle')}
        lead={tf('editLead')}
        action={
          <Button asChild variant="outline" className={heroButtonClass}>
            <Link href={routes.projects.detail(project.id)}>
              <ArrowLeft aria-hidden strokeWidth={1.75} className="size-4" />
              {tf('toDetail')}
            </Link>
          </Button>
        }
      />
      <div className="px-4 pt-2 pb-10 sm:px-6 lg:px-8">
        <ProjectForm divisions={manageable} project={project} />
      </div>
    </main>
  )
}
