import type { Schemas } from '@tig/api-client'
import { ClipboardCheck, Plus, Server, Sparkles, Users } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { routes } from '@/shared/lib/routes'
import { UserRef } from '@/shared/ui/user-ref'
import { PeriodBar, ProjectPeriod } from '../project-parts'
import { projectRefOf } from '@/shared/lib/project-ref'
import { SIDE_PANEL } from './detail-styles'

type Project = Schemas['ProjectDto']

const QUICK_ACTION =
  'flex items-center gap-2.5 rounded-xl bg-background px-3 py-2.5 text-sm font-bold transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none'

export function SidePanel({
  project,
  period,
  canCreateAdr,
  canCreateReview,
}: {
  project: Project
  period: Schemas['PeriodProgressDto']
  canCreateAdr: boolean
  canCreateReview: boolean
}) {
  return (
    <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain lg:pb-2">
      <ProfilePanel project={project} period={period} />
      <TeamPanel project={project} />
      <SystemsPanel project={project} />
      {project.status === 'active' ? (
        <QuickPanel project={project} canCreateAdr={canCreateAdr} canCreateReview={canCreateReview} />
      ) : null}
    </aside>
  )
}

function SideRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="shrink-0 text-xs font-bold text-muted">{label}</dt>
      <dd className="min-w-0 text-right text-sm break-keep">{children}</dd>
    </div>
  )
}

function ProfilePanel({ project, period }: { project: Project; period: Schemas['PeriodProgressDto'] }) {
  const t = useTranslations('projects')
  return (
    <section aria-labelledby="profile-title" className={SIDE_PANEL}>
      <h2 id="profile-title" className="text-base font-black text-brand">
        {t('detail.profile')}
      </h2>
      <dl className="flex flex-col gap-2">
        <SideRow label={t('detail.key')}>
          <span className="font-mono font-bold">{projectRefOf(project)}</span>
        </SideRow>
        <SideRow label={t('detail.client')}>
          {project.client ? (
            <Link
              href={routes.clients.solutions(project.client.id, { project: project.id })}
              title={t('detail.clientSolutions')}
              className="font-bold text-link hover:underline"
            >
              {project.client.name}
            </Link>
          ) : (
            <span className="font-bold">{t('detail.clientNone')}</span>
          )}
        </SideRow>
        <SideRow label={t('detail.phase')}>
          <span className="font-bold">{t(`phase.${project.phase}`)}</span>
        </SideRow>
        <SideRow label={t('detail.period')}>
          <ProjectPeriod startsOn={project.startsOn} endsOn={project.endsOn} />
        </SideRow>
      </dl>
      {period.elapsedPct !== null || period.daysLeft !== null ? (
        <div className="flex flex-col gap-1.5">
          <PeriodBar pct={period.elapsedPct} overrun={period.overrun} className="h-1.5" />
          <p className="flex justify-between gap-2 text-xs text-muted">
            {period.elapsedPct !== null ? (
              <span>{t('detail.elapsed', { pct: period.elapsedPct })}</span>
            ) : (
              <span />
            )}
            {period.daysLeft !== null && project.status === 'active' ? (
              <span className={cn('font-bold', period.overrun && 'text-st-rejected')}>
                {period.daysLeft < 0
                  ? t('detail.overrun', { n: -period.daysLeft })
                  : t('detail.daysLeft', { n: period.daysLeft })}
              </span>
            ) : null}
          </p>
        </div>
      ) : null}
      {project.description ? (
        <p className="border-t pt-3 text-sm leading-relaxed whitespace-pre-line text-foreground">
          {project.description}
        </p>
      ) : null}
    </section>
  )
}

function TeamPanel({ project }: { project: Project }) {
  const t = useTranslations('projects.detail')
  const member = (user: Project['pm']) =>
    user ? <UserRef user={user} /> : <span className="text-muted">{t('unassigned')}</span>
  return (
    <section aria-labelledby="team-title" className={SIDE_PANEL}>
      <h2 id="team-title" className="flex items-center gap-2 text-base font-black text-brand">
        <Users aria-hidden className="size-4" />
        {t('team')}
      </h2>
      <dl className="flex flex-col gap-2">
        <SideRow label={t('leadArchitect')}>{member(project.leadArchitect)}</SideRow>
        <SideRow label={t('pm')}>{member(project.pm)}</SideRow>
      </dl>
    </section>
  )
}

function SystemsPanel({ project }: { project: Project }) {
  const t = useTranslations('projects.detail')
  return (
    <section aria-labelledby="systems-title" className={SIDE_PANEL}>
      <h2 id="systems-title" className="flex items-center gap-2 text-base font-black text-brand">
        <Server aria-hidden className="size-4" />
        {t('systems')}
        <span className="font-mono text-xs font-bold text-muted">{project.systems.length}</span>
      </h2>
      {project.systems.length === 0 ? (
        <p className="text-xs text-muted">{t('noSystems')}</p>
      ) : (
        <ul className="flex flex-wrap gap-1.5">
          {project.systems.map((s) => (
            <li key={s.id}>
              <Link
                href={routes.systems.reviews(s.id, { name: s.name })}
                className="inline-flex items-center gap-1.5 rounded-full bg-background px-2.5 py-1 text-xs font-bold shadow-[0_0_0_1px_var(--border)] transition-colors hover:text-primary hover:shadow-[0_0_0_1px_var(--primary)]"
              >
                {s.name}
                {s.division !== project.division ? (
                  <span className="font-medium text-muted">{s.division}</span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function QuickPanel({
  project,
  canCreateAdr,
  canCreateReview,
}: {
  project: Project
  canCreateAdr: boolean
  canCreateReview: boolean
}) {
  const t = useTranslations('projects.detail')
  return (
    <section aria-labelledby="quick-title" className={SIDE_PANEL}>
      <h2 id="quick-title" className="text-base font-black text-brand">
        {t('quick')}
      </h2>
      <div className="flex flex-col gap-1.5">
        {canCreateAdr ? (
          <Link href={routes.adrs.create({ project: projectRefOf(project) })} className={QUICK_ACTION}>
            <Plus aria-hidden className="size-4 text-primary" />
            {t('newAdr')}
          </Link>
        ) : null}
        {canCreateReview ? (
          <Link
            href={routes.reviews.create(project.systems[0], projectRefOf(project))}
            className={QUICK_ACTION}
          >
            <ClipboardCheck aria-hidden className="size-4 text-primary" />
            {t('newReview')}
          </Link>
        ) : null}
        <Link href={routes.advisor.create(projectRefOf(project))} className={QUICK_ACTION}>
          <Sparkles aria-hidden className="size-4 text-primary" />
          {t('newAdvice')}
        </Link>
      </div>
    </section>
  )
}
