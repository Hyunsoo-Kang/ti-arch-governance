'use client'

import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Presentation } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { routes } from '@/shared/lib/routes'
import { ProposalStrip, stripCounts } from '@/shared/ui/proposal-strip'
import { SectionHead } from '@/shared/ui/record'

/** 072 이 프로젝트의 제안서 진행 한 줄. 쓰는 일은 제안서 메뉴에서 한다 */
export function ProposalSection({ projectId }: { projectId: string }) {
  const t = useTranslations('projects.detail.proposal')
  const { data } = useQuery({
    queryKey: ['proposal-shelf', 'project', projectId] as const,
    queryFn: () => unwrap(api.GET('/api/v1/project-proposals', { params: { query: { projectId } } })),
  })
  const proposal = data?.items[0]
  if (!proposal || (!proposal.started && !proposal.canEdit)) return null
  const { items, written } = stripCounts(proposal.chapters)
  return (
    <section aria-labelledby="proposal-title" className="m-fade-up flex flex-col gap-3">
      <SectionHead id="proposal-title" icon={Presentation} title={t('title')} />
      <div className="group relative flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl bg-surface px-4 py-3.5">
        {items > 0 ? <ProposalStrip size="sm" chapters={proposal.chapters} /> : null}
        <p className="min-w-0 flex-1 basis-48 text-[13px] text-muted tabular-nums">
          {items > 0
            ? t('progress', { written, items, placed: proposal.placed, principles: proposal.principles })
            : t('none')}
        </p>
        <Link
          href={routes.proposals.detail(projectId)}
          className="inline-flex items-center gap-1.5 text-[13px] font-bold text-link after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-primary"
        >
          {items > 0 ? t('open') : t('start')}
          <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    </section>
  )
}
