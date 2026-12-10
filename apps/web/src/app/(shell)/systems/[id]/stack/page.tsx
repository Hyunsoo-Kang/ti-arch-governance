import { ArrowLeft, Waypoints } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { StackForm } from '@/features/systems/stack-form'
import { serverApi } from '@/shared/lib/api/server'
import { routes } from '@/shared/lib/routes'
import { isUuid } from '@/shared/lib/uuid'
import { Button, heroButtonClass } from '@/shared/ui/button'
import { HERO } from '@/shared/ui/hero-images'
import { AdminForbidden, AdminHeading } from '../../../admin/admin-heading'

/** 045 시스템 서버 구성 고치기. ?project=<id>면 저장·취소 뒤 그 프로젝트로 돌아간다 */
export default async function SystemStackPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ id }, query, t, api] = await Promise.all([
    params,
    searchParams,
    getTranslations('systems.stack.form'),
    serverApi(),
  ])
  const [{ data: stack }, { data: terms }] = await Promise.all([
    api.GET('/api/v1/systems/{id}/stack', { params: { path: { id } } }),
    api.GET('/api/v1/taxonomy/terms', { params: { query: { scheme: 'tech_category' } } }),
  ])
  if (!stack) notFound()
  const project = isUuid(query['project']) ? query['project'] : null
  const back = project
    ? routes.projects.detail(project)
    : routes.systems.reviews(id, { name: stack.system.name })
  if (!stack.canEdit) return <AdminForbidden message={t('noScope')} />
  return (
    <main>
      <AdminHeading
        eyebrow={t('eyebrow', { division: stack.system.division.name })}
        image={HERO.systemStack}
        wrapTitle
        title={t('title', { name: stack.system.name })}
        lead={t('lead')}
        action={
          <span className="flex flex-wrap gap-2">
            {stack.system.clientId ? (
              <Button asChild variant="outline" className={heroButtonClass}>
                <Link
                  href={routes.clients.solutions(stack.system.clientId, project ? { project } : undefined)}
                >
                  <Waypoints aria-hidden strokeWidth={1.75} className="size-4" />
                  {t('solutions')}
                </Link>
              </Button>
            ) : null}
            <Button asChild variant="outline" className={heroButtonClass}>
              <Link href={back}>
                <ArrowLeft aria-hidden strokeWidth={1.75} className="size-4" />
                {t('back')}
              </Link>
            </Button>
          </span>
        }
      />
      <div className="px-4 pt-2 pb-10 sm:px-6 lg:px-8">
        <StackForm stack={stack} categories={terms ?? []} back={back} />
      </div>
    </main>
  )
}
