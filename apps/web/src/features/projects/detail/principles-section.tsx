'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { ArrowUpRight, Landmark } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { projectRefOf } from '@/shared/lib/project-ref'
import { routes } from '@/shared/lib/routes'
import { EmptyState } from '@/shared/ui/empty-state'
import { QueryError } from '@/shared/ui/query-error'
import { AreaTag, SectionHead, stagger } from '@/shared/ui/record'
import { NeedsReviewBadge, StatusBadge } from '@/shared/ui/status-badge'
import { EMPTY_BOX, ROW_PILL } from './detail-styles'

const SHOWN = 8

export const projectPrinciplesKey = (ref: string) => ['project-principles', ref] as const

/** 067 이 프로젝트에 붙은 원칙(고객사 프로젝트만). 요구사항 원칙이 주로 여기 모인다 */
export function PrinciplesSection({ project }: { project: Schemas['ProjectDto'] }) {
  const t = useTranslations('projects.detail')
  const ref = projectRefOf(project)
  const list = useQuery({
    queryKey: projectPrinciplesKey(ref),
    queryFn: () =>
      unwrap(api.GET('/api/v1/principles', { params: { query: { project: ref, limit: SHOWN } } })),
  })
  if (!project.client) return null
  const total = list.data?.total ?? 0
  return (
    <section aria-labelledby="principles-title" className="m-fade-up flex flex-col gap-3" style={stagger(2)}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <SectionHead
          id="principles-title"
          icon={Landmark}
          title={t('principles')}
          meta={total > 0 ? t('count', { n: total }) : undefined}
        />
        {total > 0 ? (
          <Link
            href={routes.principles.catalog({ division: project.division, project: ref })}
            className="inline-flex items-center gap-1 text-xs font-bold text-link hover:underline"
          >
            {t('openCatalog')}
            <ArrowUpRight aria-hidden className="size-3.5" />
          </Link>
        ) : null}
      </div>
      {list.isError ? (
        <QueryError query={list} className={EMPTY_BOX} />
      ) : list.isPending ? (
        <div aria-hidden className="h-24 animate-pulse rounded-xl bg-surface" />
      ) : total === 0 ? (
        <EmptyState compact className={EMPTY_BOX} title={t('noPrinciples')} />
      ) : (
        <>
          <ol className="divide-y rounded-xl bg-background">
            {list.data.items.map((p) => (
              <li
                key={p.code}
                className="relative flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 transition-colors hover:bg-surface sm:flex-nowrap"
              >
                <span className="w-24 shrink-0 font-mono text-xs text-muted">{p.code}</span>
                <AreaTag area={p.area} />
                <Link
                  href={routes.principles.detail(p.code)}
                  className="min-w-0 flex-1 basis-40 truncate text-sm font-bold text-foreground after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset"
                >
                  {p.name}
                </Link>
                <span className="flex shrink-0 items-center gap-1.5">
                  {p.needsReview ? <NeedsReviewBadge className={ROW_PILL} /> : null}
                  <StatusBadge status={p.status} className={ROW_PILL} />
                </span>
              </li>
            ))}
          </ol>
          {total > list.data.items.length ? (
            <p className="text-xs text-muted">{t('morePrinciples', { n: total - list.data.items.length })}</p>
          ) : null}
        </>
      )}
    </section>
  )
}
