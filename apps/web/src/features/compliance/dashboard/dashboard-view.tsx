import type { Schemas } from '@tig/api-client'
import { AlarmClock, ArrowRight, CalendarX2, ShieldAlert } from 'lucide-react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { cn } from '@/shared/lib/cn'
import { formatRate, GRADE_FILL, GRADES, type Grade, STAGES, type Stage } from './grade-marks'
import { type AssessmentFilters, listHref } from './list-filters'
import { RateGauge } from './rate-gauge'

type Dashboard = Schemas['DashboardDto']
type Grades = Schemas['GradeCountsDto']

const DAY_MS = 86_400_000

const STAGE_DOT: Record<Stage, string> = {
  draft: 'bg-white/40',
  self_submitted: 'bg-st-needs',
  in_review: 'bg-cyan',
  approved: 'bg-st-accepted',
  waived: 'bg-st-waiver',
  rejected: 'bg-st-rejected',
  superseded: 'bg-white/25',
  discarded: 'bg-white/25',
}

/** KST 오늘(YYYY-MM-DD) 기준 남은 날 */
function daysUntil(day: string, today: string): number {
  return Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY_MS)
}

/**
 * 컴플라이언스 현황판(006 FR-043): 계기판(평균 준수율·진행 단계), 부문별 등급 분포 띠, 미준수 상위 근거,
 * 만료 임박 예외와 기한 지난 시정 조치. 모든 숫자는 걸러진 평가 목록으로 가는 링크다.
 */
export function DashboardView({
  data,
  scope,
  divisionNames,
  today,
}: {
  data: Dashboard
  /** 목록 링크에 함께 실을 범위(회차·부문) */
  scope: Pick<AssessmentFilters, 'campaignId' | 'division' | 'from' | 'to'>
  divisionNames: Record<string, string>
  today: string
}) {
  const t = useTranslations('compliance.views.dashboard')
  const tg = useTranslations('compliance.views.grade')
  const ts = useTranslations('compliance.views.stage')
  const href = (patch: Partial<AssessmentFilters>) => listHref({ ...scope, ...patch })
  const approved = GRADES.reduce((n, g) => n + data.grades[g], 0)
  const stages = STAGES.filter((s) => (data.progress[s] ?? 0) > 0)

  if (data.total === 0)
    return (
      <p className="rounded-2xl border border-dashed px-6 py-14 text-center text-sm text-muted">
        {t('empty')}
      </p>
    )

  return (
    <div className="flex flex-col gap-8">
      {/* 계기판 */}
      <section
        aria-labelledby="cmp-board-title"
        className="relative overflow-hidden rounded-2xl bg-navy text-white shadow-card"
      >
        <span aria-hidden className="m-dash-flow absolute inset-x-0 top-0 h-1 text-cyan/60" />
        <h2 id="cmp-board-title" className="sr-only">
          {t('boardTitle')}
        </h2>
        <div className="grid gap-8 px-6 py-7 md:grid-cols-[260px_minmax(0,1fr)] md:items-center lg:px-8">
          <div className="flex flex-col items-center gap-2">
            <RateGauge rate={data.averageRate} label={t('averageRate')} caption="AVG COMPLIANCE" />
            <p className="text-xs text-white/70">{t('averageOf', { count: approved })}</p>
          </div>
          <div className="flex min-w-0 flex-col gap-6">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
              <Figure label={t('total')} value={data.total} href={href({})} />
              <Figure
                label={t('approved')}
                value={approved}
                href={href({ stage: 'approved' })}
                hint={t('approvedHint')}
              />
              <Figure
                label={t('incomplete')}
                value={data.incompleteAtClose}
                href={href({ overdue: true })}
                alert={data.incompleteAtClose > 0}
              />
              <Figure
                label={t('overdueActions')}
                value={data.overdueActions.length}
                href={href({ overdueActions: true })}
                alert={data.overdueActions.length > 0}
              />
            </dl>
            <div>
              <p className="text-[11px] font-bold tracking-[0.25em] text-cyan">{t('progress')}</p>
              <div aria-hidden className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                {stages.map((s, i) => (
                  <span
                    key={s}
                    className={cn('m-wipe-right h-full', STAGE_DOT[s])}
                    style={{
                      width: `${((data.progress[s] ?? 0) / data.total) * 100}%`,
                      animationDelay: `${300 + i * 120}ms`,
                    }}
                  />
                ))}
              </div>
              <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                {stages.map((s) => (
                  <li key={s}>
                    <Link
                      href={href({ stage: s })}
                      className="inline-flex items-center gap-1.5 rounded text-white/80 hover:text-white focus-visible:ring-2 focus-visible:ring-cyan focus-visible:outline-none"
                    >
                      <span aria-hidden className={cn('size-2 rounded-full', STAGE_DOT[s])} />
                      {ts(s)}
                      <span className="font-black text-white tabular-nums">{data.progress[s]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 부문별 등급 분포 */}
      <section aria-labelledby="cmp-grades-title" className="flex flex-col gap-4">
        <SectionTitle id="cmp-grades-title" title={t('gradesTitle')} lead={t('gradesLead')} />
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
          {GRADES.map((g) => (
            <li key={g} className="inline-flex items-center gap-1.5">
              <span aria-hidden className={cn('size-2.5 rounded-sm', GRADE_FILL[g])} />
              {tg(g)}
            </li>
          ))}
        </ul>
        <ol className="flex flex-col divide-y border-y">
          <GradeBand
            label={t('allDivisions')}
            grades={data.grades}
            averageRate={data.averageRate}
            href={(g) => href({ grade: g })}
            strong
            delay={0}
          />
          {data.byDivision.map((d, i) => (
            <GradeBand
              key={d.division}
              label={divisionNames[d.division] ?? d.division}
              grades={d.grades}
              averageRate={d.averageRate}
              href={(g) => href({ grade: g, division: d.division })}
              delay={(i + 1) * 110}
            />
          ))}
        </ol>
      </section>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        {/* 미준수 상위 근거 */}
        <section aria-labelledby="cmp-top-title" className="flex flex-col gap-4">
          <SectionTitle id="cmp-top-title" title={t('topTitle')} lead={t('topLead')} />
          {data.topGrounds.length === 0 ? (
            <Empty>{t('topEmpty')}</Empty>
          ) : (
            <ol className="flex flex-col gap-1">
              {data.topGrounds.map((g, i) => {
                const max = data.topGrounds[0]?.count ?? 1
                return (
                  <li key={g.label}>
                    <Link
                      href={href({ groundCode: g.code, groundItemNo: g.itemNo })}
                      className="group grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-xl px-2 py-2 transition-colors hover:bg-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
                    >
                      <span className="text-right font-mono text-xs font-bold text-muted tabular-nums">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="min-w-0 truncate text-sm">
                        <span className="font-mono text-xs font-bold text-brand group-hover:text-primary">
                          {g.label}
                        </span>
                        {g.title ? <span className="ml-2 text-foreground">{g.title}</span> : null}
                      </span>
                      <span className="row-span-2 self-center text-lg font-black text-st-rejected tabular-nums">
                        {g.count}
                      </span>
                      <span
                        aria-hidden
                        className="col-start-2 h-1.5 overflow-hidden rounded-full bg-surface-2"
                      >
                        <span
                          className="m-wipe-right block h-full rounded-full bg-gradient-to-r from-st-rejected/50 to-st-rejected"
                          style={{
                            width: `${(g.count / max) * 100}%`,
                            animationDelay: `${200 + i * 70}ms`,
                            animationDuration: '700ms',
                          }}
                        />
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ol>
          )}
        </section>

        <div className="flex flex-col gap-8">
          {/* 만료 임박 예외 */}
          <section aria-labelledby="cmp-exp-title" className="flex flex-col gap-3">
            <SectionTitle
              id="cmp-exp-title"
              title={t('exceptionsTitle')}
              lead={t('exceptionsLead')}
              icon={<ShieldAlert aria-hidden className="size-4" />}
              count={data.expiringExceptions.length}
            />
            {data.expiringExceptions.length === 0 ? (
              <Empty>{t('exceptionsEmpty')}</Empty>
            ) : (
              <ul className="flex flex-col divide-y rounded-xl border">
                {data.expiringExceptions.map((e) => {
                  const days = e.expiresOn ? daysUntil(e.expiresOn, today) : null
                  return (
                    <li key={`${e.assessmentCode}-${e.itemKey}`}>
                      <Link
                        href={`/compliance/${e.assessmentCode}`}
                        className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none focus-visible:ring-inset"
                      >
                        <span className="font-mono text-xs font-bold text-muted">
                          {e.assessmentCode} {e.itemKey}
                        </span>
                        <span className="min-w-0 flex-1 truncate">
                          {e.kind === 'adr' && e.adr ? (
                            <span className="font-mono text-xs font-bold text-link">{e.adr}</span>
                          ) : (
                            (e.reason ?? t('ownException'))
                          )}
                        </span>
                        {days === null ? null : (
                          <span
                            className={cn(
                              'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black tabular-nums',
                              days < 0
                                ? 'bg-st-rejected/12 text-st-rejected'
                                : 'bg-st-needs/14 text-st-needs',
                            )}
                          >
                            {days < 0 ? t('expired') : days === 0 ? t('today') : t('dday', { days })}
                          </span>
                        )}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {/* 기한 지난 시정 조치 */}
          <section aria-labelledby="cmp-act-title" className="flex flex-col gap-3">
            <SectionTitle
              id="cmp-act-title"
              title={t('actionsTitle')}
              lead={t('actionsLead')}
              icon={<AlarmClock aria-hidden className="size-4" />}
              count={data.overdueActions.length}
              more={
                data.overdueActions.length > 0 ? (
                  <Link
                    href={href({ overdueActions: true })}
                    className="inline-flex items-center gap-1 text-xs font-bold text-link hover:underline"
                  >
                    {t('actionsAll')}
                    <ArrowRight aria-hidden className="size-3.5" />
                  </Link>
                ) : null
              }
            />
            {data.overdueActions.length === 0 ? (
              <Empty>{t('actionsEmpty')}</Empty>
            ) : (
              <ul className="flex flex-col divide-y rounded-xl border">
                {data.overdueActions.map((a) => (
                  <li key={`${a.assessmentCode}-${a.no}`}>
                    <Link
                      href={`/compliance/${a.assessmentCode}?action=${a.no}`}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-surface focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none focus-visible:ring-inset"
                    >
                      <span className="font-mono text-xs font-bold text-muted">
                        {a.assessmentCode} A-{a.no}
                      </span>
                      <span className="min-w-0 flex-1 truncate">
                        {a.title ?? ''}
                        {a.assignee ? (
                          <span className="ml-2 text-xs text-muted">{a.assignee.name}</span>
                        ) : null}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-st-rejected/12 px-2 py-0.5 text-[11px] font-black text-st-rejected tabular-nums">
                        <CalendarX2 aria-hidden className="size-3" />
                        {t('overdueBy', { days: Math.max(1, -daysUntil(a.dueOn, today)) })}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

function Figure({
  label,
  value,
  href,
  hint,
  alert = false,
}: {
  label: string
  value: number
  href: string
  hint?: string
  alert?: boolean
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-bold tracking-wide text-white/65">{label}</dt>
      <dd className="mt-1">
        <Link
          href={href}
          title={hint}
          className={cn(
            'group inline-flex items-baseline gap-1 rounded text-3xl leading-none font-black tabular-nums focus-visible:ring-2 focus-visible:ring-cyan focus-visible:outline-none',
            alert ? 'text-[#ff9b8a]' : 'text-white',
          )}
        >
          <span className="m-value-roll inline-block">{value}</span>
          <ArrowRight
            aria-hidden
            className="size-4 self-center opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-70"
          />
        </Link>
      </dd>
    </div>
  )
}

function SectionTitle({
  id,
  title,
  lead,
  icon,
  count,
  more,
}: {
  id: string
  title: string
  lead: string
  icon?: ReactNode
  count?: number
  more?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
      <div className="min-w-0">
        <h2 id={id} className="flex items-center gap-2 text-lg font-black text-brand">
          {icon}
          {title}
          {count !== undefined ? (
            <span className="text-sm font-bold text-muted tabular-nums">{count}</span>
          ) : null}
        </h2>
        <p className="text-xs text-muted">{lead}</p>
      </div>
      {more ? <span className="ml-auto">{more}</span> : null}
    </div>
  )
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed px-4 py-5 text-center text-xs text-muted">{children}</p>
  )
}

/** 부문 하나의 등급 띠: 조각마다 그 등급 목록으로 가는 링크, 숫자는 글로도 보인다 */
function GradeBand({
  label,
  grades,
  averageRate,
  href,
  strong = false,
  delay,
}: {
  label: string
  grades: Grades
  averageRate: number | null
  href: (grade: Grade) => string
  strong?: boolean
  delay: number
}) {
  const t = useTranslations('compliance.views.dashboard')
  const tg = useTranslations('compliance.views.grade')
  const total = GRADES.reduce((n, g) => n + grades[g], 0)
  return (
    <li className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)_auto]">
      <span className={cn('truncate text-sm', strong ? 'font-black text-brand' : 'font-bold')}>{label}</span>
      {total === 0 ? (
        <span className="text-xs text-muted">{t('noApproved')}</span>
      ) : (
        <span
          className={cn(
            'm-wipe-right flex w-full gap-0.5 overflow-hidden rounded-md',
            strong ? 'h-7' : 'h-5',
          )}
          style={{ animationDelay: `${200 + delay}ms`, animationDuration: '900ms' }}
        >
          {GRADES.filter((g) => grades[g] > 0).map((g) => (
            <Link
              key={g}
              href={href(g)}
              className={cn(
                'grid min-w-6 place-items-center text-[11px] font-black text-background transition-[filter] hover:brightness-110 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none focus-visible:ring-inset',
                GRADE_FILL[g],
                g === 'none' && 'text-foreground',
              )}
              style={{ flexGrow: grades[g], flexBasis: 0 }}
            >
              {/* 보이는 숫자 대신 읽을 문장(aria-label을 쓰면 보이는 글자와 이름이 어긋난다) */}
              <span aria-hidden className="tabular-nums">
                {grades[g]}
              </span>
              <span className="sr-only">
                {t('bandSegment', { division: label, grade: tg(g), count: grades[g] })}
              </span>
            </Link>
          ))}
        </span>
      )}
      <span className="col-start-2 text-xs text-muted tabular-nums sm:col-start-auto sm:w-32 sm:text-right">
        {t('bandTotal', { count: total })}
        <span className="ml-2 font-black text-foreground">{formatRate(averageRate)}</span>
      </span>
    </li>
  )
}
