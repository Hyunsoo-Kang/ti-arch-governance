import { ArrowUpRight } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { DecisionGraph } from '@/features/adrs/decision-graph'
import { serverApi } from '@/shared/lib/api/server'
import { Button } from '@/shared/ui/button'
import { AdminHeading } from '../../../admin/admin-heading'
import { HERO } from '@/shared/ui/hero-images'

/** 관계 보기(004 FR-026): 대체 사슬·근거·같은 기술 ADR */
export default async function AdrGraphPage({ params }: { params: Promise<{ code: string }> }) {
  const [{ code }, t, api] = await Promise.all([params, getTranslations('adrs'), serverApi()])
  const [{ data: graph }, { data: detail }] = await Promise.all([
    api.GET('/api/v1/adrs/{code}/graph', { params: { path: { code } } }),
    api.GET('/api/v1/adrs/{code}', { params: { path: { code } } }),
  ])
  if (!graph || !detail) notFound()
  return (
    <main>
      <AdminHeading
        eyebrow={code}
        image={HERO.adrGraph}
        title={t('graph.title')}
        lead={`${detail.current.title} · ${t('graph.lead')}`}
        action={
          <Button
            asChild
            variant="outline"
            className="rounded-full border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20"
          >
            <Link href={`/adrs/${code}`}>
              {t('editor.toDetail')}
              <ArrowUpRight aria-hidden strokeWidth={1.75} className="size-4" />
            </Link>
          </Button>
        }
      />
      <div className="px-4 pb-16 sm:px-6 lg:px-8">
        <DecisionGraph graph={graph} />
      </div>
    </main>
  )
}
