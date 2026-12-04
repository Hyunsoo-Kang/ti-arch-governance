import { webLinks } from '@tig/rules'
import type { ProjectView } from '../../taxonomy/index.js'
import { periodProgress, type PeriodProgress } from '../domain/dates.js'
import { type GateProgress, gateProgress, nextGate } from '../domain/gate-progress.js'
import { computeHealth, type HealthLevel, type HealthSignal } from '../domain/health.js'
import type { ActivityKind } from '../domain/hub-codes.js'
import type { HubAssessment, HubData, HubReview } from './hub/hub-data.js'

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

/** 한 프로젝트 몫으로 나눈 허브 자료 */
export interface Slice {
  project: ProjectView
  data: HubData
  reviews: HubReview[]
  assessments: HubAssessment[]
  gates: (GateProgress & { reviews: HubReview[] })[]
}

const ACTIVITY_AI_MAX = 2

export function sliceOf(project: ProjectView, data: HubData, today: string): Slice {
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

export function summaryOf(slice: Slice, today: string): ProjectSummaryView {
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
    lastActivityAt: activityOf(slice)[0]?.at ?? null,
  }
}

function decisionEvents(slice: Slice): ActivityView[] {
  return slice.data.adrs.flatMap((a) => {
    const base = { code: a.code, title: a.title, href: webLinks.artifact('ADR', a.code) }
    const created: ActivityView = { ...base, at: a.createdAt, kind: 'adr_created' }
    return a.approvedAt ? [created, { ...base, at: a.approvedAt, kind: 'adr_approved' }] : [created]
  })
}

function reviewEvents(slice: Slice): ActivityView[] {
  return slice.reviews.flatMap((r) => {
    const base = { code: r.code, title: r.title, href: webLinks.artifact('REV', r.code) }
    const created: ActivityView = { ...base, at: r.createdAt, kind: 'review_created' }
    return r.resultAt ? [created, { ...base, at: r.resultAt, kind: 'review_result' }] : [created]
  })
}

function assessmentEvents(slice: Slice): ActivityView[] {
  return slice.assessments.flatMap((a) => {
    const href = webLinks.artifact('CMP', a.code)
    const approved: ActivityView[] = a.approvedAt
      ? [{ at: a.approvedAt, kind: 'assessment_approved', code: a.code, title: a.title, href }]
      : []
    const actions = a.actions.flatMap((x): ActivityView[] =>
      x.title
        ? [{ at: x.createdAt, kind: 'action_created', code: `${a.code} #${x.no}`, title: x.title, href }]
        : [],
    )
    return [...approved, ...actions]
  })
}

function aiEvents(slice: Slice): ActivityView[] {
  // AI 요청은 따로 절이 있어 최근 활동에는 두 건만 둔다
  return slice.data.aiRequests.slice(0, ACTIVITY_AI_MAX).map((r) => ({
    at: r.createdAt,
    kind: 'ai_request',
    code: null,
    title: r.summary,
    href: webLinks.advisor(r.id),
  }))
}

/** 최근 활동(새로운 것 먼저): 결정·리뷰·평가·시정 조치·AI 요청에서 날짜가 있는 사건만 */
export function activityOf(slice: Slice): ActivityView[] {
  return [
    ...decisionEvents(slice),
    ...reviewEvents(slice),
    ...assessmentEvents(slice),
    ...aiEvents(slice),
  ].sort((a, b) => b.at.localeCompare(a.at))
}
