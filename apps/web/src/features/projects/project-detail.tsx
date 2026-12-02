'use client'

import type { Schemas } from '@tig/api-client'
import {
  Activity,
  ArrowUpRight,
  Ban,
  Bot,
  CheckCircle2,
  CircleCheck,
  CircleDashed,
  CircleDot,
  ClipboardCheck,
  Clock,
  FlaskConical,
  GitBranch,
  Hourglass,
  Layers,
  type LucideIcon,
  Milestone,
  Pencil,
  Plus,
  Server,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { formatKstDate } from '@/shared/lib/datetime'
import { AreaTag, SectionHead, stagger } from '@/shared/ui/record'
import { NeedsReviewBadge, StatusBadge, type VersionStatus } from '@/shared/ui/status-badge'
import { UserRef } from '@/shared/ui/user-ref'
import { PROJECT_PHASES } from './project-filters'
import {
  DueText,
  HEALTH_META,
  HealthBadge,
  isHealth,
  isPhase,
  PeriodBar,
  ProjectPeriod,
  ProjectStatusBadge,
  useSignalText,
} from './project-parts'

type Overview = Schemas['ProjectOverviewDto']
type Signal = Overview['health']['signals'][number]

const panel = 'flex flex-col gap-3 rounded-2xl bg-surface p-5'
const empty = 'text-sm text-muted'
const VERSION_STATUSES = ['draft', 'in_review', 'approved', 'rejected', 'waived', 'superseded', 'deprecated']
const isVersionStatus = (s: string): s is VersionStatus => VERSION_STATUSES.includes(s)

/**
 * 프로젝트 허브(012 US2): 머리(단계 진행·건강 이유) → 게이트 진행 → 결정 → 기술 기준 적합성 → 컴플라이언스 → AI 권고 → 활동.
 * 옆 칸(고정): 개요·팀·관련 시스템·바로 하기. 비어 있는 절은 상자 없이 한 줄로 알린다.
 */
export function ProjectDetail({
  overview,
  canCreateAdr,
  canCreateReview,
}: {
  overview: Overview
  canCreateAdr: boolean
  canCreateReview: boolean
}) {
  const { project } = overview
  const key = `${project.division}/${project.code}`
  return (
    <div className="grid gap-8 px-4 pt-3 pb-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:px-8">
      <article className="flex min-w-0 flex-col gap-9">
        <HubHeader overview={overview} />
        <GatesSection overview={overview} />
        <DecisionsSection overview={overview} projectKey={key} />
        <TechSection overview={overview} />
        <ComplianceSection overview={overview} />
        <AiSection overview={overview} />
        <ActivitySection overview={overview} />
      </article>
      <SidePanel overview={overview} canCreateAdr={canCreateAdr} canCreateReview={canCreateReview} />
    </div>
  )
}

/* ───────────────────────── 머리: 단계 진행 + 건강 이유 ───────────────────────── */

function HubHeader({ overview }: { overview: Overview }) {
  const { project, health } = overview
  const closed = project.status === 'closed'
  return (
    <header className="m-fade-up flex flex-col gap-4" style={stagger(0)}>
      <div className="flex flex-wrap items-center gap-2">
        {/* 머리 배지 셋은 같은 높이(h-6)·글자(text-xs) */}
        <span className="inline-flex h-6 items-center rounded-md bg-surface-2 px-2.5 font-mono text-xs font-bold">
          {project.division}/{project.code}
        </span>
        <ProjectStatusBadge status={project.status} className={HEAD_PILL} />
        {closed ? null : <HealthBadge level={health.level} className={HEAD_PILL} />}
      </div>
      <PhaseStepper phase={project.phase} closed={closed} />
      {closed ? null : <HealthReasons overview={overview} />}
    </header>
  )
}

/** 일곱 단계 진행: 지난 단계는 채우고, 지금 단계는 점이 커지며, 연결선이 지금 단계까지 자란다 */
function PhaseStepper({ phase, closed }: { phase: string; closed: boolean }) {
  const t = useTranslations('projects')
  const at = PROJECT_PHASES.indexOf(isPhase(phase) ? phase : 'planning')
  return (
    <section aria-labelledby="phase-title" className="flex flex-col gap-2">
      <h2 id="phase-title" className="text-[11px] font-bold tracking-wide text-muted">
        {t('detail.phaseTrack')}
      </h2>
      <ol className="relative grid grid-cols-7">
        <span
          aria-hidden
          className="absolute top-[9px] right-[7%] left-[7%] h-0.5 rounded-full bg-surface-2"
        />
        <span
          aria-hidden
          className={cn(
            'm-grow-x absolute top-[9px] left-[7%] h-0.5 rounded-full',
            closed ? 'bg-muted' : 'bg-primary',
          )}
          style={{ width: `${(at / (PROJECT_PHASES.length - 1)) * 86}%` }}
        />
        {PROJECT_PHASES.map((p, i) => {
          const state = stepState(i, at)
          return (
            <li
              key={p}
              aria-current={state === 'current' ? 'step' : undefined}
              className="relative flex flex-col items-center gap-1.5 text-center"
            >
              <span
                aria-hidden
                className={cn(
                  'grid size-5 place-items-center rounded-full ring-4 ring-background transition-transform',
                  state === 'done' && (closed ? 'bg-muted/60' : 'bg-primary/60'),
                  state === 'current' && (closed ? 'bg-muted' : 'scale-110 bg-primary'),
                  state === 'next' && 'bg-surface-2',
                )}
              >
                {state === 'current' ? <span className="size-2 rounded-full bg-background" /> : null}
              </span>
              <span
                className={cn(
                  'text-[11px] break-keep sm:text-xs',
                  state === 'current' ? 'font-black text-foreground' : 'text-muted',
                )}
              >
                {t(`phase.${p}`)}
                {state === 'current' ? <span className="sr-only">{t('detail.currentPhase')}</span> : null}
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

const stepState = (i: number, at: number) => (i < at ? 'done' : i === at ? 'current' : 'next')
const refChip =
  'inline-flex h-5 items-center rounded-md bg-background/80 px-1.5 font-mono text-[11px] text-foreground'
/** 배지 크기 두 가지: 머리(h-6·text-xs), 목록 줄 안(h-5·11px) */
const HEAD_PILL = 'h-6 px-2.5 py-0 text-xs'
const ROW_PILL = 'h-5 px-2 py-0 text-[11px]'

/** 신호마다 근거 항목으로 가는 주소 */
function refHref(signal: Signal, ref: string): string | null {
  switch (signal.key) {
    case 'gate_overdue':
    case 'gate_due_soon':
      return '#gates-title'
    case 'prohibited_tech':
    case 'sunset_passed':
    case 'sunset_soon':
      return '#tech-title'
    case 'adr_needs_review':
      return `/adrs/${ref}`
    case 'noncompliant_assessment':
    case 'noncompliant_items':
    case 'action_overdue':
    case 'exception_expiring':
      return `/compliance/${ref.split(' ')[0]}`
    case 'finding_overdue':
      return `/reviews/${ref.split(' ')[0]}`
    default:
      return null
  }
}

function HealthReasons({ overview }: { overview: Overview }) {
  const t = useTranslations('projects.detail')
  const text = useSignalText()
  const { level, signals } = overview.health
  if (!isHealth(level)) return null
  const meta = HEALTH_META[level]
  if (signals.length === 0)
    return (
      <p className={cn('flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm', meta.tint)}>
        <CircleCheck aria-hidden className={cn('size-4 shrink-0', meta.text)} />
        {t('noReasons')}
      </p>
    )
  return (
    <section
      aria-labelledby="reasons-title"
      className={cn('flex flex-col gap-2 rounded-2xl px-4 py-3.5 sm:px-5', meta.tint)}
    >
      <h2 id="reasons-title" className={cn('flex items-center gap-2 text-sm font-black', meta.text)}>
        <meta.icon aria-hidden className="size-4" />
        {t('reasons', { n: signals.length })}
      </h2>
      <ul className="flex flex-col gap-1.5">
        {signals.map((s) => (
          <li key={s.key} className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
            <span
              aria-hidden
              className={cn(
                'size-1.5 shrink-0 translate-y-[-2px] rounded-full',
                HEALTH_META[s.level === 'risk' ? 'risk' : 'watch'].dot,
              )}
            />
            <span className="font-bold">{text(s)}</span>
            <span className="sr-only">{s.level === 'risk' ? t('riskSignal') : t('watchSignal')}</span>
            <span className="flex flex-wrap gap-1">
              {s.refs.slice(0, 6).map((ref) => {
                const href = refHref(s, ref)
                return href ? (
                  <Link key={ref} href={href} className={cn(refChip, 'hover:text-primary')}>
                    {ref}
                  </Link>
                ) : (
                  <span key={ref} className={refChip}>
                    {ref}
                  </span>
                )
              })}
              {s.refs.length > 6 ? <span className="text-xs text-muted">+{s.refs.length - 6}</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/* ───────────────────────── 게이트 진행 ───────────────────────── */

const GATE_META: Record<string, { icon: LucideIcon; tone: string; node: string }> = {
  passed: { icon: CheckCircle2, tone: 'text-st-accepted', node: 'bg-st-accepted text-white' },
  in_review: { icon: Clock, tone: 'text-st-review', node: 'bg-st-review text-white' },
  draft: { icon: Pencil, tone: 'text-st-draft', node: 'bg-st-draft text-white' },
  rejected: { icon: XCircle, tone: 'text-st-rejected', node: 'bg-st-rejected text-white' },
  upcoming: { icon: CircleDashed, tone: 'text-muted', node: 'bg-surface-2 text-muted' },
}

const UPCOMING = { icon: CircleDashed, tone: 'text-muted', node: 'bg-surface-2 text-muted' }

function GatesSection({ overview }: { overview: Overview }) {
  const t = useTranslations('projects')
  const { gates } = overview
  const passed = gates.filter((g) => g.state === 'passed').length
  return (
    <section
      aria-labelledby="gates-title"
      className="m-fade-up flex scroll-mt-24 flex-col gap-3"
      style={stagger(1)}
    >
      <SectionHead
        id="gates-title"
        icon={Milestone}
        title={t('detail.gates')}
        meta={gates.length > 0 ? t('detail.gatesMeta', { passed, total: gates.length }) : undefined}
      />
      {gates.length === 0 ? (
        <p className={empty}>{t('detail.noGates')}</p>
      ) : (
        <ol className="flex flex-col gap-0 md:grid md:grid-flow-col md:auto-cols-fr md:gap-3">
          {gates.map((g, i) => {
            const meta = GATE_META[g.state] ?? UPCOMING
            const Icon = meta.icon
            const last = i === gates.length - 1
            return (
              <li key={g.id} className="relative flex gap-3 pb-4 md:flex-col md:gap-2 md:pb-0">
                {!last ? (
                  <span
                    aria-hidden
                    className={cn(
                      'absolute top-8 bottom-0 left-[15px] w-0.5 rounded-full md:top-[15px] md:right-[-12px] md:bottom-auto md:left-9 md:h-0.5 md:w-auto',
                      g.state === 'passed' ? 'bg-st-accepted/50' : 'bg-surface-2',
                    )}
                  />
                ) : null}
                <span
                  aria-hidden
                  className={cn(
                    'relative z-10 grid size-8 shrink-0 place-items-center rounded-full ring-4 ring-background',
                    meta.node,
                    g.overdue && 'ring-st-rejected/25',
                  )}
                >
                  <Icon className="size-4" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <h3 className="text-sm font-black text-foreground">{g.name}</h3>
                    <span className={cn('text-xs font-bold', meta.tone)}>{t(`gateState.${g.state}`)}</span>
                  </div>
                  <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                    {g.dueOn ? (
                      <>
                        <span className="font-mono tabular-nums">
                          {t('detail.planned', { date: g.dueOn })}
                        </span>
                        <DueText daysLeft={g.daysLeft} />
                      </>
                    ) : (
                      <span>{t('detail.unplanned')}</span>
                    )}
                  </p>
                  {g.reviews.length === 0 ? (
                    <p className="text-xs text-muted">{t('detail.noReview')}</p>
                  ) : (
                    <ul className="flex flex-col gap-1">
                      {g.reviews.map((r) => (
                        <li
                          key={r.code}
                          className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs"
                        >
                          <Link
                            href={`/reviews/${r.code}`}
                            className="font-mono font-bold text-link hover:underline"
                          >
                            {r.code}
                          </Link>
                          <span className="truncate text-foreground">{r.system.name}</span>
                          {isVersionStatus(r.status) ? (
                            <StatusBadge status={r.status} className={ROW_PILL} />
                          ) : null}
                          {r.result ? (
                            <span className="text-[11px] font-bold text-st-accepted">
                              {t(`detail.result.${r.result}`)}
                            </span>
                          ) : null}
                          {r.openFindings > 0 ? (
                            <span className="text-[11px] text-st-needs">
                              {t('detail.openFindings', { n: r.openFindings })}
                            </span>
                          ) : null}
                          {r.progressOnly ? (
                            <span className="text-[11px] text-muted">{t('detail.progressOnly')}</span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      )}
      {overview.findings.open > 0 ? (
        <p className="text-xs text-muted">
          {t('detail.findings', { open: overview.findings.open, overdue: overview.findings.overdue })}
        </p>
      ) : null}
    </section>
  )
}

/* ───────────────────────── 결정(ADR) ───────────────────────── */

const DECISION_BAR: { key: keyof Overview['decisions']['counts']; tone: string }[] = [
  { key: 'approved', tone: 'bg-st-accepted' },
  { key: 'in_review', tone: 'bg-st-review' },
  { key: 'draft', tone: 'bg-st-draft' },
  { key: 'rejected', tone: 'bg-st-rejected' },
  { key: 'superseded', tone: 'bg-st-superseded' },
  { key: 'deprecated', tone: 'bg-st-deprecated' },
]
const DECISIONS_SHOWN = 8

function DecisionsSection({ overview, projectKey }: { overview: Overview; projectKey: string }) {
  const t = useTranslations('projects.detail')
  const ts = useTranslations('status')
  const { decisions } = overview
  const parts = DECISION_BAR.filter((p) => decisions.counts[p.key] > 0)
  return (
    <section aria-labelledby="adrs-title" className="m-fade-up flex flex-col gap-3" style={stagger(2)}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <SectionHead
          id="adrs-title"
          icon={GitBranch}
          title={t('decisions')}
          meta={decisions.total > 0 ? t('count', { n: decisions.total }) : undefined}
        />
        {decisions.total > 0 ? (
          <Link
            href={`/adrs?project=${encodeURIComponent(projectKey)}&includeRetired=true`}
            className="inline-flex items-center gap-1 text-xs font-bold text-link hover:underline"
          >
            {t('openList')}
            <ArrowUpRight aria-hidden className="size-3.5" />
          </Link>
        ) : null}
      </div>
      {decisions.total === 0 ? (
        <p className={empty}>{t('noDecisions')}</p>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <div aria-hidden className="flex h-2 overflow-hidden rounded-full bg-surface-2">
              {parts.map((p, i) => (
                <span
                  key={p.key}
                  className={cn('m-grow-x h-full first:rounded-l-full last:rounded-r-full', p.tone)}
                  style={{ width: `${(decisions.counts[p.key] / decisions.total) * 100}%`, ...stagger(i) }}
                />
              ))}
            </div>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
              {parts.map((p) => (
                <li key={p.key} className="inline-flex items-center gap-1.5">
                  <span aria-hidden className={cn('size-2 rounded-full', p.tone)} />
                  {ts(p.key)}
                  <span className="font-mono font-bold tabular-nums">{decisions.counts[p.key]}</span>
                </li>
              ))}
              {decisions.needsReview > 0 ? (
                <li className="inline-flex items-center gap-1.5 font-bold text-st-needs">
                  {t('needsReview', { n: decisions.needsReview })}
                </li>
              ) : null}
            </ul>
          </div>
          <ol className="divide-y rounded-xl bg-background">
            {decisions.items.slice(0, DECISIONS_SHOWN).map((a) => (
              <li
                key={a.code}
                className="relative flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 transition-colors hover:bg-surface sm:flex-nowrap"
              >
                <span className="w-20 shrink-0 font-mono text-xs text-muted">{a.code}</span>
                {a.area ? <AreaTag area={a.area} /> : null}
                <Link
                  href={`/adrs/${a.code}`}
                  className="min-w-0 flex-1 basis-40 truncate text-sm font-bold text-foreground after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-inset"
                >
                  {a.title}
                </Link>
                <span className="flex shrink-0 items-center gap-1.5">
                  {a.needsReview ? <NeedsReviewBadge className={ROW_PILL} /> : null}
                  {isVersionStatus(a.status) ? <StatusBadge status={a.status} className={ROW_PILL} /> : null}
                </span>
              </li>
            ))}
          </ol>
          {decisions.items.length > DECISIONS_SHOWN ? (
            <p className="text-xs text-muted">
              {t('moreDecisions', { n: decisions.items.length - DECISIONS_SHOWN })}
            </p>
          ) : null}
        </>
      )}
    </section>
  )
}

/* ───────────────────────── 기술 기준 적합성 ───────────────────────── */

const LEVEL_META: Record<string, { icon: LucideIcon; tone: string; tint: string }> = {
  standard: { icon: CheckCircle2, tone: 'text-st-accepted', tint: '' },
  allowed: { icon: CircleCheck, tone: 'text-st-review', tint: '' },
  assess: { icon: FlaskConical, tone: 'text-st-waiver', tint: '' },
  sunset: { icon: Hourglass, tone: 'text-st-needs', tint: 'bg-st-needs/8' },
  prohibited: { icon: Ban, tone: 'text-st-rejected', tint: 'bg-st-rejected/8' },
}

function TechSection({ overview }: { overview: Overview }) {
  const t = useTranslations('projects.detail')
  const tl = useTranslations('baselines.levels')
  const { technologies, project } = overview
  const flagged = technologies.filter((x) => x.level === 'prohibited' || x.level === 'sunset').length
  return (
    <section
      aria-labelledby="tech-title"
      className="m-fade-up flex scroll-mt-24 flex-col gap-3"
      style={stagger(3)}
    >
      <SectionHead
        id="tech-title"
        icon={Layers}
        title={t('tech')}
        meta={technologies.length > 0 ? t('techMeta', { n: technologies.length, flagged }) : undefined}
      />
      {technologies.length === 0 ? (
        <p className={empty}>{t('noTech')}</p>
      ) : (
        <>
          <p className="text-xs text-muted">{t('techLead', { division: project.divisionName })}</p>
          <ul className="flex flex-col gap-1">
            {technologies.map((x) => {
              const meta = x.level ? LEVEL_META[x.level] : undefined
              const Icon = meta?.icon ?? CircleDot
              return (
                <li
                  key={x.id}
                  className={cn(
                    'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-xl px-3 py-2 sm:grid-cols-[minmax(0,1.2fr)_8rem_minmax(0,1fr)]',
                    meta?.tint,
                  )}
                >
                  <span className="truncate text-sm font-bold">{x.name}</span>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 text-xs font-bold',
                      meta?.tone ?? 'text-muted',
                    )}
                  >
                    <Icon aria-hidden className="size-3.5" />
                    {x.level ? tl(x.level as 'standard') : t('noLevel')}
                    {x.sunsetDays !== null ? (
                      <span className="ml-1 font-mono">
                        {x.sunsetDays < 0
                          ? t('sunsetPassed', { n: -x.sunsetDays })
                          : t('sunsetIn', { n: x.sunsetDays })}
                      </span>
                    ) : null}
                  </span>
                  <span className="col-span-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted sm:col-span-1">
                    {x.citation ? (
                      <Link
                        href={`/baselines/${x.citation.split('@')[0]}`}
                        className="font-mono hover:text-primary"
                      >
                        {x.citation}
                      </Link>
                    ) : null}
                    {x.adrs.map((code) => (
                      <Link
                        key={code}
                        href={`/adrs/${code}`}
                        className="font-mono font-bold text-link hover:underline"
                      >
                        {code}
                      </Link>
                    ))}
                  </span>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}

/* ───────────────────────── 컴플라이언스 ───────────────────────── */

const GRADE_BAR = [
  { key: 'compliant', tone: 'bg-st-accepted' },
  { key: 'partial', tone: 'bg-st-needs' },
  { key: 'noncompliant', tone: 'bg-st-rejected' },
  { key: 'pending', tone: 'bg-st-draft' },
] as const

function ComplianceSection({ overview }: { overview: Overview }) {
  const t = useTranslations('projects.detail')
  const { compliance } = overview
  const total = compliance.assessments.length
  return (
    <section aria-labelledby="compliance-title" className="m-fade-up flex flex-col gap-3" style={stagger(4)}>
      <SectionHead
        id="compliance-title"
        icon={ShieldCheck}
        title={t('compliance')}
        meta={total > 0 ? t('count', { n: total }) : undefined}
      />
      {total === 0 ? (
        <p className={empty}>{t('noAssessments')}</p>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <div aria-hidden className="flex h-2 overflow-hidden rounded-full bg-surface-2">
              {GRADE_BAR.filter((g) => compliance.grades[g.key] > 0).map((g, i) => (
                <span
                  key={g.key}
                  className={cn('m-grow-x h-full', g.tone)}
                  style={{ width: `${(compliance.grades[g.key] / total) * 100}%`, ...stagger(i) }}
                />
              ))}
            </div>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
              {GRADE_BAR.filter((g) => compliance.grades[g.key] > 0).map((g) => (
                <li key={g.key} className="inline-flex items-center gap-1.5">
                  <span aria-hidden className={cn('size-2 rounded-full', g.tone)} />
                  {t(`grade.${g.key}`)}
                  <span className="font-mono font-bold tabular-nums">{compliance.grades[g.key]}</span>
                </li>
              ))}
            </ul>
          </div>
          <ol className="divide-y rounded-xl bg-background">
            {compliance.assessments.map((a) => (
              <li key={a.code} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5">
                <Link
                  href={`/compliance/${a.code}`}
                  className="w-20 shrink-0 font-mono text-xs font-bold text-link hover:underline"
                >
                  {a.code}
                </Link>
                <span className="min-w-0 flex-1 basis-40 truncate text-sm">{a.system.name}</span>
                <span className="flex shrink-0 flex-wrap items-center gap-2 text-xs">
                  {a.grade ? (
                    <span
                      className={cn(
                        'font-bold',
                        a.grade === 'compliant'
                          ? 'text-st-accepted'
                          : a.grade === 'partial'
                            ? 'text-st-needs'
                            : 'text-st-rejected',
                      )}
                    >
                      {t(`grade.${a.grade}`)}
                      {a.rate !== null ? (
                        <span className="ml-1 font-mono">{(a.rate / 10).toFixed(1)}%</span>
                      ) : null}
                    </span>
                  ) : (
                    <span className="text-muted">{t('grade.pending')}</span>
                  )}
                  {a.noncompliantItems > 0 ? (
                    <span className="text-st-rejected">
                      {t('noncompliantItems', { n: a.noncompliantItems })}
                    </span>
                  ) : null}
                  {a.openActions > 0 ? (
                    <span className="text-muted">{t('openActions', { n: a.openActions })}</span>
                  ) : null}
                </span>
              </li>
            ))}
          </ol>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <h3 className="text-xs font-bold text-muted">{t('actions')}</h3>
              {compliance.actions.length === 0 ? (
                <p className="text-xs text-muted">{t('noActions')}</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {compliance.actions.slice(0, 6).map((x) => (
                    <li
                      key={`${x.assessmentCode}-${x.no}`}
                      className="flex min-w-0 items-center gap-2 text-xs"
                    >
                      <Link
                        href={`/compliance/${x.assessmentCode}`}
                        className="shrink-0 font-mono text-muted hover:text-primary"
                      >
                        {x.assessmentCode} #{x.no}
                      </Link>
                      <span className={cn('min-w-0 flex-1 truncate', !x.title && 'text-muted italic')}>
                        {x.title ?? t('hiddenTitle')}
                      </span>
                      <DueText daysLeft={x.daysLeft} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <h3 className="text-xs font-bold text-muted">{t('exceptions')}</h3>
              {compliance.exceptions.length === 0 ? (
                <p className="text-xs text-muted">{t('noExceptions')}</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {compliance.exceptions.slice(0, 6).map((e) => (
                    <li
                      key={`${e.assessmentCode}-${e.itemKey}`}
                      className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs"
                    >
                      <Link
                        href={`/compliance/${e.assessmentCode}`}
                        className="font-mono text-muted hover:text-primary"
                      >
                        {e.assessmentCode} {e.itemKey}
                      </Link>
                      {e.adrCode ? (
                        <Link
                          href={`/adrs/${e.adrCode}`}
                          className="font-mono font-bold text-link hover:underline"
                        >
                          {e.adrCode}
                        </Link>
                      ) : null}
                      <span className="ml-auto">
                        {e.expired ? (
                          <span className="font-bold text-st-rejected">{t('expired')}</span>
                        ) : e.expiresOn ? (
                          <DueText daysLeft={e.daysLeft} />
                        ) : (
                          <span className="text-muted">{t('noExpiry')}</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  )
}

/* ───────────────────────── AI 권고 ───────────────────────── */

function AiSection({ overview }: { overview: Overview }) {
  const t = useTranslations('projects.detail')
  const { ai } = overview
  return (
    <section aria-labelledby="ai-title" className="m-fade-up flex flex-col gap-3" style={stagger(5)}>
      <SectionHead
        id="ai-title"
        icon={Bot}
        title={t('ai')}
        meta={ai.total > 0 ? t('aiMeta', { n: ai.total }) : undefined}
      />
      {ai.items.length === 0 ? (
        <p className={empty}>{t('noAi')}</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {ai.items.map((r) => (
            <li key={r.id} className="flex min-w-0 items-center gap-3 text-sm">
              <Sparkles aria-hidden className="size-3.5 shrink-0 text-primary" />
              <Link href={`/advisor/${r.id}`} className="min-w-0 flex-1 truncate hover:text-primary">
                {r.summary || t(`aiKind.${r.kind as 'advice'}`)}
              </Link>
              <span className="shrink-0 text-xs text-muted">{t(`aiKind.${r.kind as 'advice'}`)}</span>
              <span className="shrink-0 font-mono text-xs text-muted">{formatKstDate(r.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/* ───────────────────────── 활동 ───────────────────────── */

const ACTIVITY_DOT: Record<string, string> = {
  adr_created: 'bg-st-draft',
  adr_approved: 'bg-st-accepted',
  review_created: 'bg-st-draft',
  review_result: 'bg-st-accepted',
  assessment_approved: 'bg-st-accepted',
  action_created: 'bg-st-needs',
  ai_request: 'bg-primary',
}

function ActivitySection({ overview }: { overview: Overview }) {
  const t = useTranslations('projects.detail')
  const { activity } = overview
  return (
    <section aria-labelledby="activity-title" className="m-fade-up flex flex-col gap-3" style={stagger(6)}>
      <SectionHead id="activity-title" icon={Activity} title={t('activity')} />
      {activity.length === 0 ? (
        <p className={empty}>{t('noActivity')}</p>
      ) : (
        <ol className="relative flex flex-col">
          {activity.map((e, i) => (
            <li key={`${e.kind}-${e.code ?? e.href}-${e.at}`} className="relative flex gap-3 pb-3 last:pb-0">
              {i < activity.length - 1 ? (
                <span aria-hidden className="absolute top-4 bottom-0 left-[5px] w-px bg-border" />
              ) : null}
              <span
                aria-hidden
                className={cn(
                  'relative mt-1.5 size-[11px] shrink-0 rounded-full ring-4 ring-background',
                  ACTIVITY_DOT[e.kind] ?? 'bg-muted',
                )}
              />
              <div className="flex min-w-0 flex-1 items-baseline gap-x-2 text-sm">
                <span className="shrink-0 text-xs font-bold text-muted">
                  {t(`activityKind.${e.kind as 'adr_created'}`)}
                </span>
                {e.code && e.href ? (
                  <Link
                    href={e.href}
                    className="shrink-0 font-mono text-xs font-bold text-link hover:underline"
                  >
                    {e.code}
                  </Link>
                ) : null}
                {!e.code && e.href ? (
                  <Link href={e.href} className="min-w-0 flex-1 truncate text-foreground hover:text-primary">
                    {e.title}
                  </Link>
                ) : (
                  <span className="min-w-0 flex-1 truncate text-foreground">{e.title}</span>
                )}
                <span className="shrink-0 font-mono text-xs text-muted">{formatKstDate(e.at)}</span>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

/* ───────────────────────── 옆 칸 ───────────────────────── */

function SideRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="shrink-0 text-xs font-bold text-muted">{label}</dt>
      <dd className="min-w-0 text-right text-sm break-keep">{children}</dd>
    </div>
  )
}

function SidePanel({
  overview,
  canCreateAdr,
  canCreateReview,
}: {
  overview: Overview
  canCreateAdr: boolean
  canCreateReview: boolean
}) {
  const t = useTranslations('projects')
  const { project, period } = overview
  const key = `${project.division}/${project.code}`
  const qp = encodeURIComponent(key)
  const phase = isPhase(project.phase) ? project.phase : PROJECT_PHASES[0]
  const firstSystem = project.systems[0]
  const action =
    'flex items-center gap-2.5 rounded-xl bg-background px-3 py-2.5 text-sm font-bold transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none'
  return (
    <aside className="flex flex-col gap-4 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain lg:pb-2">
      <section aria-labelledby="profile-title" className={panel}>
        <h2 id="profile-title" className="text-base font-black text-brand">
          {t('detail.profile')}
        </h2>
        <dl className="flex flex-col gap-2">
          <SideRow label={t('detail.key')}>
            <span className="font-mono font-bold">{key}</span>
          </SideRow>
          <SideRow label={t('detail.phase')}>
            <span className="font-bold">{t(`phase.${phase}`)}</span>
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

      <section aria-labelledby="team-title" className={panel}>
        <h2 id="team-title" className="flex items-center gap-2 text-base font-black text-brand">
          <Users aria-hidden className="size-4" />
          {t('detail.team')}
        </h2>
        <dl className="flex flex-col gap-2">
          <SideRow label={t('detail.leadArchitect')}>
            {project.leadArchitect ? (
              <UserRef user={project.leadArchitect} />
            ) : (
              <span className="text-muted">{t('detail.unassigned')}</span>
            )}
          </SideRow>
          <SideRow label={t('detail.pm')}>
            {project.pm ? (
              <UserRef user={project.pm} />
            ) : (
              <span className="text-muted">{t('detail.unassigned')}</span>
            )}
          </SideRow>
        </dl>
      </section>

      <section aria-labelledby="systems-title" className={panel}>
        <h2 id="systems-title" className="flex items-center gap-2 text-base font-black text-brand">
          <Server aria-hidden className="size-4" />
          {t('detail.systems')}
          <span className="font-mono text-xs font-bold text-muted">{project.systems.length}</span>
        </h2>
        {project.systems.length === 0 ? (
          <p className="text-xs text-muted">{t('detail.noSystems')}</p>
        ) : (
          <ul className="flex flex-wrap gap-1.5">
            {project.systems.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/systems/${s.id}/reviews?name=${encodeURIComponent(s.name)}`}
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

      {project.status === 'active' ? (
        <section aria-labelledby="quick-title" className={panel}>
          <h2 id="quick-title" className="text-base font-black text-brand">
            {t('detail.quick')}
          </h2>
          <div className="flex flex-col gap-1.5">
            {canCreateAdr ? (
              <Link href={`/adrs/new?project=${qp}`} className={action}>
                <Plus aria-hidden className="size-4 text-primary" />
                {t('detail.newAdr')}
              </Link>
            ) : null}
            {canCreateReview ? (
              <Link
                href={`/reviews/new?project=${qp}${firstSystem ? `&systemId=${firstSystem.id}&systemName=${encodeURIComponent(firstSystem.name)}` : ''}`}
                className={action}
              >
                <ClipboardCheck aria-hidden className="size-4 text-primary" />
                {t('detail.newReview')}
              </Link>
            ) : null}
            <Link href={`/advisor/new?project=${qp}`} className={action}>
              <Sparkles aria-hidden className="size-4 text-primary" />
              {t('detail.newAdvice')}
            </Link>
          </div>
        </section>
      ) : null}
    </aside>
  )
}
