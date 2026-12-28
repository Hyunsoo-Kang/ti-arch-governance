import { FolderKanban } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { OutlineBoard } from '@/features/proposals/outline-board'
import { ProposalSwitcher } from '@/features/proposals/proposal-switcher'
import { serverApi } from '@/shared/lib/api/server'
import { routes } from '@/shared/lib/routes'
import { Button, heroButtonClass } from '@/shared/ui/button'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../../admin/admin-heading'

export default async function ProjectOutlinePage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, api, t] = await Promise.all([params, serverApi(), getTranslations('proposals')])
  const [{ data: project }, { data: outline }] = await Promise.all([
    api.GET('/api/v1/projects/{id}', { params: { path: { id } } }),
    api.GET('/api/v1/projects/{id}/outline', { params: { path: { id } } }),
  ])
  if (!project || !outline) notFound()
  return (
    <main>
      <AdminHeading
        eyebrow={project.client?.name ?? project.divisionName}
        image={HERO.proposalDetail}
        wrapTitle
        title={project.name}
        lead={t('lead')}
        action={
          <div className="flex flex-wrap gap-2">
            <ProposalSwitcher projectId={project.id} />
            <Button asChild variant="outline" className={heroButtonClass}>
              <Link href={routes.projects.detail(project.id)}>
                <FolderKanban aria-hidden strokeWidth={1.75} className="size-4" />
                {t('toProject')}
              </Link>
            </Button>
          </div>
        }
      />
      <OutlineBoard projectId={project.id} initial={outline} />
    </main>
  )
}
