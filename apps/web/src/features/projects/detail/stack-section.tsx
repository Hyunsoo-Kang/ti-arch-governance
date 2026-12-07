'use client'

import { useQueries } from '@tanstack/react-query'
import type { Schemas } from '@tig/api-client'
import { HardDrive, Pencil, Plus } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { cn } from '@/shared/lib/cn'
import { formatKstDateTime } from '@/shared/lib/datetime'
import { LEVEL_TONE } from '@/shared/lib/level-tone'
import { sharedQueries } from '@/shared/lib/query/shared-queries'
import { routes } from '@/shared/lib/routes'
import { EmptyState } from '@/shared/ui/empty-state'
import { QueryError } from '@/shared/ui/query-error'
import { SectionHead, stagger } from '@/shared/ui/record'
import { ServerRoleIcon } from '@/shared/ui/server-role-icon'
import { IntelBadges, VulnLinks } from '@/shared/ui/tech-intel-badges'
import { EMPTY_BOX } from './detail-styles'

type Stack = Schemas['SystemStackDto']
type Component = Schemas['StackComponentDto']

/** 기준선이 막는 버전: 금지, 또는 퇴출 예정 */
const violates = (c: Component) => c.baseline?.level === 'prohibited' || c.baseline?.level === 'sunset'

const flagged = (c: Component) =>
  violates(c) ||
  (c.intel !== null &&
    (c.intel.cycle?.state === 'eol' || c.intel.cycle?.state === 'soon' || c.intel.vulnerabilities.total > 0))

/** 045 운영 구성: 프로젝트에 연결된 시스템마다 실제 서버와 구성 요소 버전, 그 버전의 지원 종료·취약점 */
export function StackSection({ project }: { project: Schemas['ProjectDto'] }) {
  const t = useTranslations('systems.stack')
  const stacks = useQueries({ queries: project.systems.map((s) => sharedQueries.systemStack(s.id)) })
  const loaded = stacks.flatMap((q) => (q.data ? [q.data] : []))
  const servers = loaded.reduce((n, s) => n + s.servers.length, 0)
  const components = loaded.flatMap((s) => s.servers.flatMap((v) => v.components))
  return (
    <section
      aria-labelledby="stack-title"
      className="m-fade-up flex scroll-mt-24 flex-col gap-3"
      style={stagger(4)}
    >
      <SectionHead
        id="stack-title"
        icon={HardDrive}
        title={t('title')}
        meta={
          components.length > 0
            ? t('meta', {
                servers,
                components: components.length,
                flagged: components.filter(flagged).length,
              })
            : undefined
        }
      />
      {project.systems.length === 0 ? (
        <EmptyState compact className={EMPTY_BOX} title={t('noSystems')} />
      ) : (
        <>
          <p className="text-xs text-muted">{t('lead')}</p>
          <div className="flex flex-col gap-3">
            {project.systems.map((system, i) => {
              const query = stacks[i]
              if (!query || query.isPending)
                return <div key={system.id} className="h-24 animate-pulse rounded-2xl bg-surface" />
              if (query.isError)
                return (
                  <div key={system.id} className="rounded-2xl bg-surface p-4">
                    <QueryError query={query} compact />
                  </div>
                )
              return <SystemStack key={system.id} stack={query.data} projectId={project.id} />
            })}
          </div>
        </>
      )}
    </section>
  )
}

function SystemStack({ stack, projectId }: { stack: Stack; projectId: string }) {
  const t = useTranslations('systems.stack')
  const editHref = routes.systems.stack(stack.system.id, { project: projectId })
  return (
    <article className="flex flex-col gap-3 rounded-2xl bg-surface p-4 sm:p-5">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-black text-brand">{stack.system.name}</h3>
        <span className="flex items-center gap-3 text-xs text-muted">
          {stack.updatedAt ? t('updatedAt', { at: formatKstDateTime(stack.updatedAt) }) : null}
          {stack.canEdit && stack.servers.length > 0 ? (
            <Link
              href={editHref}
              className="inline-flex items-center gap-1 font-bold text-link hover:underline"
            >
              <Pencil aria-hidden className="size-3.5" />
              {t('edit')}
            </Link>
          ) : null}
        </span>
      </header>
      {stack.servers.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed p-4">
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-bold">{t('empty')}</span>
            <span className="text-xs text-muted">{t('emptyHint')}</span>
          </span>
          {stack.canEdit ? (
            <Link
              href={editHref}
              className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-white transition-opacity hover:opacity-90"
            >
              <Plus aria-hidden className="size-3.5" />
              {t('add')}
            </Link>
          ) : null}
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {stack.servers.map((server) => (
            <li
              key={server.id}
              className="grid gap-2 rounded-xl bg-background p-3 sm:grid-cols-[11rem_minmax(0,1fr)]"
            >
              <div className="flex flex-col gap-1">
                <span className="inline-flex items-center gap-1.5 text-sm font-bold">
                  <ServerRoleIcon role={server.role} className="size-4 text-brand" />
                  {server.name}
                </span>
                <span className="flex flex-wrap items-center gap-1 text-[11px] text-muted">
                  <span className="rounded bg-surface-2 px-1.5 font-bold">{t(`role.${server.role}`)}</span>
                  <span
                    className={cn(
                      'rounded px-1.5 font-bold',
                      server.environment === 'prod' ? 'bg-primary/10 text-brand' : 'bg-surface-2',
                    )}
                  >
                    {t(`env.${server.environment}`)}
                  </span>
                  <span className="font-mono">{t('count', { n: server.count })}</span>
                  {server.cpuCores ? (
                    <span className="font-mono">{t('cpu', { n: server.cpuCores })}</span>
                  ) : null}
                  {server.memoryGb ? (
                    <span className="font-mono">{t('memory', { n: server.memoryGb })}</span>
                  ) : null}
                </span>
              </div>
              <ul className="flex flex-col gap-1">
                {server.components.map((c) => (
                  <ComponentRow key={c.id} component={c} />
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}

function ComponentRow({ component: c }: { component: Component }) {
  const t = useTranslations('systems.stack')
  const tl = useTranslations('baselines.levels')
  const vulns = c.intel?.vulnerabilities
  const rule = c.baseline
  return (
    <li className={cn('rounded-lg px-2 py-1', flagged(c) && 'bg-st-rejected/5')}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <span className="font-bold">{c.technology.name}</span>
        <span className="font-mono">{c.version}</span>
        {rule ? (
          <span
            title={`${rule.baseline} ${rule.citation}${rule.description ? ` — ${rule.description}` : ''}`}
            className={cn(
              'rounded px-1.5 text-[11px] font-bold',
              LEVEL_TONE[rule.level],
              violates(c)
                ? rule.level === 'prohibited'
                  ? 'bg-st-rejected/10'
                  : 'bg-st-needs/10'
                : 'bg-surface-2',
            )}
          >
            {t('baselineLevel', { level: tl(rule.level) })}
          </span>
        ) : null}
        <IntelBadges intel={c.intel} />
        {c.intel?.latestVersion && c.intel.latestVersion !== c.version ? (
          <span className="text-[11px] text-muted">{t('latest', { version: c.intel.latestVersion })}</span>
        ) : null}
        {c.intel === null ? <span className="text-[11px] text-muted/70">{t('noSource')}</span> : null}
        {c.note ? <span className="text-[11px] text-muted">· {c.note}</span> : null}
      </div>
      {rule && violates(c) ? (
        <p className="mt-0.5 text-[11px] text-muted">
          <span className="font-mono">
            {t('baselineRule', { citation: rule.citation, range: rule.versionLabel, level: tl(rule.level) })}
          </span>
          {rule.sunsetOn ? ` · ${t('baselineDue', { date: rule.sunsetOn })}` : null}
          {rule.description ? ` — ${rule.description}` : null}
        </p>
      ) : null}
      {vulns && vulns.total > 0 ? (
        <details className="group mt-1">
          <summary className="cursor-pointer list-none text-[11px] font-bold text-link hover:underline">
            {t('vulnShow', { n: vulns.total })}
          </summary>
          <div className="mt-1">
            <VulnLinks vulns={vulns.top} />
          </div>
        </details>
      ) : null}
    </li>
  )
}
