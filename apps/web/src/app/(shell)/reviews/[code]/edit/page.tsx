import { ArrowUpRight } from 'lucide-react'
import { aiEnabled } from '../../../advisor/ai-status'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { ReviewEditorWithAi } from './review-editor-with-ai'
import { serverApi } from '@/shared/lib/api/server'
import { Button } from '@/shared/ui/button'
import { HERO } from '@/shared/ui/hero-images'
import { AdminHeading } from '../../../admin/admin-heading'
import { adrOptions } from '../../../adrs/adr-options'

export default async function EditReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const [{ code }, query, { categories }, t] = await Promise.all([
    params,
    searchParams,
    adrOptions(),
    getTranslations('reviews.detail'),
  ])
  const api = await serverApi()
  const { data: detail } = await api.GET('/api/v1/reviews/{code}', { params: { path: { code } } })
  if (!detail) notFound()
  if (detail.kind === 'progress' || !detail.version) redirect(`/reviews/${code}`)
  const requested = Number(query['v'])
  const versionNo = Number.isInteger(requested) && requested > 0 ? requested : detail.version.versionNo
  const { data: version } = await api.GET('/api/v1/reviews/{code}/versions/{versionNo}', {
    params: { path: { code, versionNo } },
  })
  if (!version) notFound()
  return (
    <main>
      <AdminHeading
        eyebrow={`${version.code}@v${version.versionNo}`}
        image={HERO.reviewEdit}
        title={version.title}
        lead={`${detail.system.name} · ${detail.cycle.label ?? detail.cycle.name} · ${detail.gate.name}`}
        action={
          <Button
            asChild
            variant="outline"
            className="rounded-full border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20"
          >
            <Link href={`/reviews/${code}`}>
              {t('toDetail')}
              <ArrowUpRight aria-hidden strokeWidth={1.75} className="size-4" />
            </Link>
          </Button>
        }
      />
      <div className="px-4 pb-16 sm:px-6 lg:px-8">
        <ReviewEditorWithAi
          aiEnabled={await aiEnabled()}
          key={`${code}@${versionNo}`}
          initial={version}
          systemId={detail.system.id}
          systemName={detail.system.name}
          gateName={detail.gate.name}
          canRequest={(detail.permissions?.request ?? false) && versionNo === detail.version.versionNo}
          categories={categories}
        />
      </div>
    </main>
  )
}
