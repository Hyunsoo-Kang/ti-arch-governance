'use client'

import { useQuery } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { ArrowUpRight, ClipboardCheck, GitBranch, Server } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { api } from '@/shared/lib/api/client'
import { unwrap } from '@/shared/lib/api/unwrap'
import { LoadingStatus } from '@/shared/ui/skeleton'
import { ProjectPeriod, ProjectStatusBadge } from './project-parts'

type Project = Schemas['ProjectDto']
type Row = { code: string; title: string; status: string; href: string; meta?: string }

function Section({
  icon: Icon,
  title,
  rows,
  loading,
  empty,
  more,
}: {
  icon: typeof GitBranch
  title: string
  rows: Row[]
  loading: boolean
  empty: string
  more: { href: string; label: string }
}) {
  const ts = useTranslations('status')
  const tr = useTranslations('reviews.status')
  const label = (s: string) => (ts.has(s) ? ts(s) : tr.has(s) ? tr(s) : s)
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-black text-brand">
          <Icon aria-hidden className="size-5" />
          {title}
          <span className="font-mono text-sm font-bold text-muted tabular-nums">
            {loading ? '' : rows.length}
          </span>
        </h2>
        <Link
          href={more.href}
          className="inline-flex items-center gap-1 text-sm font-bold text-link hover:underline"
        >
          {more.label}
          <ArrowUpRight aria-hidden className="size-4" />
        </Link>
      </div>
      <ol className="divide-y rounded-xl border bg-background">
        {loading ? <LoadingStatus label={title} /> : null}
        {!loading && rows.length === 0 ? (
          <li className="px-4 py-8 text-center text-sm text-muted">{empty}</li>
        ) : null}
        {rows.map((r) => (
          <li
            key={r.code}
            className="relative flex items-center gap-4 px-4 py-3 transition-colors hover:bg-surface"
          >
            <span className="w-24 shrink-0 font-mono text-xs text-muted">{r.code}</span>
            <Link
              href={r.href}
              className="min-w-0 flex-1 truncate text-sm font-bold text-foreground after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset"
            >
              {r.title}
            </Link>
            {r.meta ? <span className="hidden shrink-0 text-xs text-muted sm:inline">{r.meta}</span> : null}
            <span className="shrink-0 rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] font-bold text-foreground">
              {label(r.status)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** 프로젝트 상세(007 FR-031): 기간·관련 시스템과 이 프로젝트의 ADR·리뷰 모음 */
export function ProjectDetail({ project }: { project: Project }) {
  const t = useTranslations('projects.detail')
  const key = `${project.division}/${project.code}`
  const adrs = useQuery({
    queryKey: ['project-adrs', key],
    queryFn: () =>
      unwrap(
        api.GET('/api/v1/adrs', { params: { query: { project: key, includeRetired: true, limit: 100 } } }),
      ),
  })
  const reviews = useQuery({
    queryKey: ['project-reviews', key],
    queryFn: () => unwrap(api.GET('/api/v1/reviews', { params: { query: { project: key, limit: 100 } } })),
  })
  return (
    <div className="flex flex-col gap-10 px-4 pb-10 sm:px-6 lg:px-8">
      <dl className="grid overflow-hidden rounded-2xl border bg-background sm:grid-cols-3">
        <div className="flex flex-col gap-1.5 border-b px-5 py-4 sm:border-r sm:border-b-0">
          <dt className="text-xs font-bold text-muted">{t('status')}</dt>
          <dd>
            <ProjectStatusBadge status={project.status} />
          </dd>
        </div>
        <div className="flex flex-col gap-1.5 border-b px-5 py-4 sm:border-r sm:border-b-0">
          <dt className="text-xs font-bold text-muted">{t('period')}</dt>
          <dd>
            <ProjectPeriod startsOn={project.startsOn} endsOn={project.endsOn} />
          </dd>
        </div>
        <div className="flex flex-col gap-1.5 px-5 py-4">
          <dt className="text-xs font-bold text-muted">{t('key')}</dt>
          <dd className="font-mono text-sm font-bold text-foreground">{key}</dd>
        </div>
      </dl>
      {project.description ? (
        <p className="max-w-3xl text-sm leading-relaxed whitespace-pre-line text-foreground">
          {project.description}
        </p>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-2 text-lg font-black text-brand">
          <Server aria-hidden className="size-5" />
          {t('systems')}
        </h2>
        {project.systems.length === 0 ? (
          <p className="text-sm text-muted">{t('noSystems')}</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {project.systems.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/systems/${s.id}/reviews?name=${encodeURIComponent(s.name)}`}
                  className="inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-bold text-foreground transition-colors hover:border-primary hover:text-primary"
                >
                  {s.name}
                  <span className="text-[11px] font-medium text-muted">{s.division}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Section
        icon={GitBranch}
        title={t('adrs')}
        loading={adrs.isPending}
        empty={t('noAdrs')}
        more={{ href: `/adrs?project=${encodeURIComponent(key)}`, label: t('openList') }}
        rows={(adrs.data?.items ?? []).map((a) => ({
          code: a.code,
          title: a.title,
          status: a.status,
          href: `/adrs/${a.code}`,
          ...(a.decision ? { meta: a.decision } : {}),
        }))}
      />
      <Section
        icon={ClipboardCheck}
        title={t('reviews')}
        loading={reviews.isPending}
        empty={t('noReviews')}
        more={{ href: `/reviews?project=${encodeURIComponent(key)}`, label: t('openList') }}
        rows={(reviews.data?.items ?? []).map((r) => ({
          code: r.code,
          title: r.title,
          status: r.status,
          href: `/reviews/${r.code}`,
          meta: `${r.system.name} · ${r.gate.name}`,
        }))}
      />
    </div>
  )
}
