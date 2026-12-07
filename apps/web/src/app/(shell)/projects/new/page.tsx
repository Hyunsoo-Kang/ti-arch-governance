import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { ProjectForm } from '@/features/projects/form/project-form'
import { serverApi } from '@/shared/lib/api/server'
import { routes } from '@/shared/lib/routes'
import { Button, heroButtonClass } from '@/shared/ui/button'
import { HERO } from '@/shared/ui/hero-images'
import { AdminForbidden, AdminHeading } from '../../admin/admin-heading'
import { getMe } from '../../me'
import { manageableDivisions } from '../manageable'

export default async function NewProjectPage() {
  const [t, tf, me, api] = await Promise.all([
    getTranslations('projects'),
    getTranslations('projects.form'),
    getMe(),
    serverApi(),
  ])
  const { data: divisions } = await api.GET('/api/v1/divisions')
  const manageable = manageableDivisions(
    me,
    (divisions ?? []).map((d) => ({ code: d.code, name: d.name })),
  )
  if (manageable.length === 0) return <AdminForbidden message={tf('noScope')} />
  return (
    <main>
      <AdminHeading
        eyebrow={t('eyebrow')}
        image={HERO.projects}
        compact
        title={tf('createTitle')}
        lead={tf('createLead')}
        action={
          <Button asChild variant="outline" className={heroButtonClass}>
            <Link href={routes.projects.list()}>
              <ArrowLeft aria-hidden strokeWidth={1.75} className="size-4" />
              {tf('toList')}
            </Link>
          </Button>
        }
      />
      <div className="px-4 pt-2 pb-10 sm:px-6 lg:px-8">
        <ProjectForm divisions={manageable} />
      </div>
    </main>
  )
}
