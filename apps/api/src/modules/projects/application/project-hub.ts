import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { kstToday } from '../../../shared/time/date.js'
import { PROJECT_PHASES, type ProjectPhase, ProjectService, type ProjectView } from '../../taxonomy/index.js'
import { daysBetween, type PeriodProgress, periodProgress } from '../domain/dates.js'
import { type GateProgress, gateProgress, nextGate } from '../domain/gate-progress.js'
import { computeHealth, HEALTH_ORDER, type HealthLevel, type HealthSignal } from '../domain/health.js'
import { type HubAssessment, type HubData, ProjectHubReader, type HubReview } from './hub-reader.js'

export type ActivityKind =
  | 'adr_created'
  | 'adr_approved'
  | 'review_created'
  | 'review_result'
  | 'assessment_approved'
  | 'action_created'
  | 'ai_request'

export interface ActivityView {
  at: string
  kind: ActivityKind
  code: string | null
  title: string
  href: string | null
}

export interface ProjectSummaryView {
  health: { level: HealthLevel; signals: HealthSignal[] }
  nextGate: { id: string; name: string; state: string; dueOn: string | null; overdue: boolean } | null
  gatesPassed: number
  gatesTotal: number
  counts: { adrs: number; reviews: number; assessments: number; aiRequests: number }
  period: PeriodProgress
  lastActivityAt: string | null
}

export interface ProjectListItemView extends ProjectView {
  summary: ProjectSummaryView
}

export type PortfolioSort = 'health' | 'activity' | 'name' | 'ends'

const DECISION_STATUSES = ['draft', 'in_review', 'approved', 'rejected', 'superseded', 'deprecated'] as const
const ACTIVITY_MAX = 14
const DECISIONS_MAX = 50

/** 한 프로젝트 몫으로 나눈 허브 자료 */
interface Slice {
  project: ProjectView
  data: HubData
  reviews: HubReview[]
  assessments: HubAssessment[]
  gates: (GateProgress & { reviews: HubReview[] })[]
}

/**
 * 프로젝트 허브(spec FR-003~FR-007): 목록 요약과 상세 개요. 자료는 `ProjectHubReader`가 열람 규칙을 적용해 모은 것만 쓴다.
 */
@Injectable()
export class ProjectHub {
  constructor(
    @Inject(ProjectService) private readonly projects: ProjectService,
    @Inject(ProjectHubReader) private readonly reader: ProjectHubReader,
  ) {}

  async portfolio(
    actor: Subject,
    input: {
      q?: string
      divisionCode?: string
      status?: 'active' | 'closed'
      phase?: ProjectPhase
      health?: HealthLevel
      sort?: PortfolioSort
      page: number
      limit: number
    },
  ) {
    const projects = await this.projects.matching(actor, {
      ...(input.q ? { q: input.q } : {}),
      ...(input.divisionCode ? { divisionCode: input.divisionCode } : {}),
      ...(input.status ? { status: input.status } : {}),
    })
    const today = kstToday()
    const data = await this.reader.load(actor, projects)
    const all: ProjectListItemView[] = projects.map((project) => {
      const slice = this.slice(project, data, today)
      return { ...project, summary: this.summary(slice, today) }
    })
    const phaseOk = (i: ProjectListItemView) => !input.phase || i.phase === input.phase
    const healthOk = (i: ProjectListItemView) => !input.health || i.summary.health.level === input.health
    // 묶음 수: 단계 수는 건강 조건만, 건강 수는 단계 조건만 적용한다(고르면 바뀔 수를 미리 보인다)
    const facets = {
      phase: Object.fromEntries(
        PROJECT_PHASES.map((p) => [p, all.filter((i) => healthOk(i) && i.phase === p).length]),
      ) as Record<ProjectPhase, number>,
      health: {
        risk: all.filter((i) => phaseOk(i) && i.summary.health.level === 'risk').length,
        watch: all.filter((i) => phaseOk(i) && i.summary.health.level === 'watch').length,
        ok: all.filter((i) => phaseOk(i) && i.summary.health.level === 'ok').length,
      },
    }
    const items = all.filter((i) => phaseOk(i) && healthOk(i)).sort(comparator(input.sort ?? 'health'))
    return {
      items: items.slice((input.page - 1) * input.limit, input.page * input.limit),
      total: items.length,
      page: input.page,
      limit: input.limit,
      facets,
    }
  }

  async overview(actor: Subject, id: string) {
    const project = await this.projects.get(actor, id)
    const today = kstToday()
    const data = await this.reader.load(actor, [project])
    const slice = this.slice(project, data, today)
    const summary = this.summary(slice, today)
    const adrs = data.adrs
    const counts = Object.fromEntries(
      DECISION_STATUSES.map((s) => [s, adrs.filter((a) => a.status === s).length]),
    ) as Record<(typeof DECISION_STATUSES)[number], number>
    const technologies = (data.technologies.get(project.id) ?? []).map((t) => ({
      ...t,
      sunsetDays: t.level === 'sunset' && t.sunsetOn ? daysBetween(today, t.sunsetOn) : null,
    }))
    const grades = { compliant: 0, partial: 0, noncompliant: 0, pending: 0 }
    for (const a of slice.assessments) grades[a.grade ?? 'pending'] += 1
    const findings = slice.reviews.flatMap((r) => r.findings)
    return {
      project,
      today,
      period: summary.period,
      health: summary.health,
      nextGate: summary.nextGate,
      gates: slice.gates.map((g) => ({
        ...g,
        reviews: g.reviews.map((r) => ({
          code: r.code,
          title: r.title,
          system: r.system,
          status: r.status,
          result: r.result,
          progressOnly: r.progressOnly,
          openFindings: r.findings.filter((f) => f.open).length,
        })),
      })),
      decisions: {
        total: adrs.length,
        counts,
        needsReview: adrs.filter((a) => a.current && a.needsReview).length,
        items: [...adrs]
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
          .slice(0, DECISIONS_MAX)
          .map(({ code, title, area, status, needsReview, approvedAt, updatedAt }) => ({
            code,
            title,
            area,
            status,
            needsReview,
            approvedAt,
            updatedAt,
          })),
      },
      technologies: technologies.sort(
        (a, b) => techRank(a.level) - techRank(b.level) || a.name.localeCompare(b.name),
      ),
      findings: {
        open: findings.filter((f) => f.open).length,
        overdue: findings.filter((f) => f.open && f.dueOn !== null && f.dueOn < today).length,
      },
      compliance: {
        assessments: slice.assessments.map((a) => ({
          code: a.code,
          title: a.title,
          system: a.system,
          status: a.status,
          grade: a.grade,
          rate: a.rate,
          noncompliantItems: a.noncompliantItems,
          openActions: a.actions.filter((x) => x.open).length,
          progressOnly: a.progressOnly,
          updatedAt: a.updatedAt,
        })),
        grades,
        actions: slice.assessments
          .flatMap((a) =>
            a.actions
              .filter((x) => x.open)
              .map((x) => ({
                assessmentCode: a.code,
                no: x.no,
                title: x.title,
                status: x.status,
                dueOn: x.dueOn,
                daysLeft: daysBetween(today, x.dueOn),
                overdue: x.dueOn < today,
              })),
          )
          .sort((a, b) => a.dueOn.localeCompare(b.dueOn)),
        exceptions: slice.assessments
          .flatMap((a) =>
            a.exceptions.map((e) => ({
              assessmentCode: a.code,
              itemKey: e.itemKey,
              kind: e.kind,
              adrCode: e.adrCode,
              expiresOn: e.expiresOn,
              expired: e.expired,
              daysLeft: e.expiresOn ? daysBetween(today, e.expiresOn) : null,
            })),
          )
          .sort((a, b) => (a.expiresOn ?? '9999').localeCompare(b.expiresOn ?? '9999')),
      },
      ai: {
        total: data.aiRequests.length,
        items: data.aiRequests.slice(0, 8).map(({ projectId: _p, ...r }) => r),
      },
      activity: activity(slice).slice(0, ACTIVITY_MAX),
    }
  }

  private slice(project: ProjectView, data: HubData, today: string): Slice {
    const systemIds = new Set(project.systems.map((s) => s.id))
    const reviews = data.reviews.filter((r) => r.projectId === project.id)
    const plans = new Map(project.gatePlan.map((p) => [p.gateId, p.dueOn]))
    const progress = gateProgress(
      data.gates,
      reviews.map((r) => ({ gateId: r.gateId, status: r.status, approved: r.approved })),
      plans,
      today,
    )
    return {
      project,
      data: {
        ...data,
        adrs: data.adrs.filter((a) => a.projectId === project.id),
        aiRequests: data.aiRequests.filter((r) => r.projectId === project.id),
      },
      reviews,
      assessments: data.assessments.filter((a) => systemIds.has(a.systemId)),
      gates: progress.map((g) => ({ ...g, reviews: reviews.filter((r) => r.gateId === g.id) })),
    }
  }

  private summary(slice: Slice, today: string): ProjectSummaryView {
    const { project, data, reviews, assessments, gates } = slice
    const active = project.status === 'active'
    const health = computeHealth({
      today,
      active,
      endsOn: project.endsOn,
      gates: gates.map((g) => ({ name: g.name, state: g.state, dueOn: g.dueOn })),
      technologies: data.technologies.get(project.id) ?? [],
      adrs: data.adrs,
      assessments,
      actions: assessments.flatMap((a) => a.actions),
      findings: reviews.flatMap((r) => r.findings),
      exceptions: assessments.flatMap((a) => a.exceptions),
    })
    const next = nextGate(gates)
    const events = activity(slice)
    return {
      health,
      nextGate: next
        ? { id: next.id, name: next.name, state: next.state, dueOn: next.dueOn, overdue: next.overdue }
        : null,
      gatesPassed: gates.filter((g) => g.state === 'passed').length,
      gatesTotal: gates.length,
      counts: {
        adrs: data.adrs.length,
        reviews: reviews.length,
        assessments: assessments.length,
        aiRequests: data.aiRequests.length,
      },
      period: periodProgress({ startsOn: project.startsOn, endsOn: project.endsOn, active }, today),
      lastActivityAt: events[0]?.at ?? null,
    }
  }
}

const TECH_RANK: Record<string, number> = { prohibited: 0, sunset: 1, assess: 2, allowed: 3, standard: 4 }
const techRank = (level: string | null) => (level ? (TECH_RANK[level] ?? 5) : 5)

/** 최근 활동(새로운 것 먼저): 결정·리뷰·평가·시정 조치·AI 요청에서 날짜가 있는 사건만 */
function activity(slice: Slice): ActivityView[] {
  const events: ActivityView[] = []
  for (const a of slice.data.adrs) {
    const href = `/adrs/${a.code}`
    events.push({ at: a.createdAt, kind: 'adr_created', code: a.code, title: a.title, href })
    if (a.approvedAt)
      events.push({ at: a.approvedAt, kind: 'adr_approved', code: a.code, title: a.title, href })
  }
  for (const r of slice.reviews) {
    const href = `/reviews/${r.code}`
    events.push({ at: r.createdAt, kind: 'review_created', code: r.code, title: r.title, href })
    if (r.resultAt) events.push({ at: r.resultAt, kind: 'review_result', code: r.code, title: r.title, href })
  }
  for (const a of slice.assessments) {
    const href = `/compliance/${a.code}`
    if (a.approvedAt)
      events.push({ at: a.approvedAt, kind: 'assessment_approved', code: a.code, title: a.title, href })
    for (const x of a.actions)
      if (x.title)
        events.push({
          at: x.createdAt,
          kind: 'action_created',
          code: `${a.code} #${x.no}`,
          title: x.title,
          href,
        })
  }
  // AI 요청은 따로 절이 있어 최근 활동에는 두 건만 둔다
  for (const r of slice.data.aiRequests.slice(0, 2))
    events.push({
      at: r.createdAt,
      kind: 'ai_request',
      code: null,
      title: r.summary,
      href: `/advisor/${r.id}`,
    })
  return events.sort((a, b) => b.at.localeCompare(a.at))
}

function comparator(sort: PortfolioSort) {
  const name = (a: ProjectListItemView, b: ProjectListItemView) => a.name.localeCompare(b.name, 'ko')
  const recent = (a: ProjectListItemView, b: ProjectListItemView) =>
    (b.summary.lastActivityAt ?? '').localeCompare(a.summary.lastActivityAt ?? '')
  const status = (a: ProjectListItemView, b: ProjectListItemView) =>
    Number(a.status === 'closed') - Number(b.status === 'closed')
  switch (sort) {
    case 'name':
      return name
    case 'activity':
      return (a: ProjectListItemView, b: ProjectListItemView) => recent(a, b) || name(a, b)
    case 'ends':
      return (a: ProjectListItemView, b: ProjectListItemView) =>
        status(a, b) || (a.endsOn ?? '9999').localeCompare(b.endsOn ?? '9999') || name(a, b)
    case 'health':
      return (a: ProjectListItemView, b: ProjectListItemView) =>
        status(a, b) ||
        HEALTH_ORDER[a.summary.health.level] - HEALTH_ORDER[b.summary.health.level] ||
        b.summary.health.signals.length - a.summary.health.signals.length ||
        (a.summary.nextGate?.dueOn ?? '9999').localeCompare(b.summary.nextGate?.dueOn ?? '9999') ||
        recent(a, b) ||
        name(a, b)
  }
}
