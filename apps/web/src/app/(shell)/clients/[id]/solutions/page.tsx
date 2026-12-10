import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { SolutionsView } from '@/features/client-solutions/solutions-view'
import { serverApi } from '@/shared/lib/api/server'
import { routes } from '@/shared/lib/routes'
import { isUuid } from '@/shared/lib/uuid'
import { Button, heroButtonClass } from '@/shared/ui/button'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../../../admin/admin-heading'

/** 064 고객사 솔루션 전환 제약. ?project=<id>면 돌아가기가 그 프로젝트로 간다 */
export default async function ClientSolutionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ id }, query, t, api] = await Promise.all([
    params,
    searchParams,
    getTranslations('clientSolutions'),
    serverApi(),
  ])
  if (!isUuid(id)) notFound()
  const [{ data }, { data: terms }] = await Promise.all([
    api.GET('/api/v1/clients/{id}/solutions', { params: { path: { id } } }),
    api.GET('/api/v1/taxonomy/terms', { params: { query: { scheme: 'tech_category' } } }),
  ])
  if (!data) notFound()
  const project = isUuid(query['project']) ? query['project'] : null
  return (
    <main>
      <AdminHeading
        eyebrow={t('eyebrow', { division: data.client.division.name })}
        image={HERO.systemStack}
        wrapTitle
        title={t('title', { name: data.client.name })}
        lead={t('lead')}
        action={
          project ? (
            <Button asChild variant="outline" className={heroButtonClass}>
              <Link href={routes.projects.detail(project)}>
                <ArrowLeft aria-hidden strokeWidth={1.75} className="size-4" />
                {t('back')}
              </Link>
            </Button>
          ) : undefined
        }
      />
      <div className="px-4 pt-2 pb-10 sm:px-6 lg:px-8">
        <SolutionsView clientId={id} categories={terms ?? []} />
      </div>
    </main>
  )
}
