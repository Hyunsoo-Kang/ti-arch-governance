import type { ProjectView } from '../../taxonomy/index.js'
import { daysBetween } from '../domain/dates.js'
import { DECISION_STATUSES, type DecisionStatus, techRank } from '../domain/hub-codes.js'
import type { HubAdr, HubAiRequest, HubAssessment } from './hub/hub-data.js'
import { activityOf, type Slice, summaryOf } from './hub-slice.js'

const ACTIVITY_MAX = 14
const DECISIONS_MAX = 50
const AI_ITEMS_MAX = 8
const NO_DATE = '9999'

function gatesSection(slice: Slice) {
  return slice.gates.map((g) => ({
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
  }))
}

function decisionsSection(adrs: readonly HubAdr[]) {
  const counts = Object.fromEntries(
    DECISION_STATUSES.map((s) => [s, adrs.filter((a) => a.status === s).length]),
  ) as Record<DecisionStatus, number>
  return {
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
  }
}

function technologiesSection(slice: Slice, today: string) {
  return (slice.data.technologies.get(slice.project.id) ?? [])
    .map((t) => ({
      ...t,
      sunsetDays: t.level === 'sunset' && t.sunsetOn ? daysBetween(today, t.sunsetOn) : null,
    }))
    .sort((a, b) => techRank(a.level) - techRank(b.level) || a.name.localeCompare(b.name))
}

function findingsSection(slice: Slice, today: string) {
  const findings = slice.reviews.flatMap((r) => r.findings)
  return {
    open: findings.filter((f) => f.open).length,
    overdue: findings.filter((f) => f.open && f.dueOn !== null && f.dueOn < today).length,
  }
}

function gradeMix(assessments: readonly HubAssessment[]) {
  const grades = { compliant: 0, partial: 0, noncompliant: 0, pending: 0 }
  for (const a of assessments) grades[a.grade ?? 'pending'] += 1
  return grades
}

function openActions(assessments: readonly HubAssessment[], today: string) {
  return assessments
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
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn))
}

function exceptionsDue(assessments: readonly HubAssessment[], today: string) {
  return assessments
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
    .sort((a, b) => (a.expiresOn ?? NO_DATE).localeCompare(b.expiresOn ?? NO_DATE))
}

function complianceSection(assessments: readonly HubAssessment[], today: string) {
  return {
    assessments: assessments.map((a) => ({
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
    grades: gradeMix(assessments),
    actions: openActions(assessments, today),
    exceptions: exceptionsDue(assessments, today),
  }
}

/** 050 권고 이후 추적: 권고마다 정할 것이 몇 개 결정됐는지(추적할 것이 없으면 null) */
export type FollowUpCounts = Record<'open' | 'drafting' | 'in_review' | 'decided', number>

function aiSection(aiRequests: readonly HubAiRequest[], followUps: ReadonlyMap<string, FollowUpCounts>) {
  return {
    total: aiRequests.length,
    items: aiRequests
      .slice(0, AI_ITEMS_MAX)
      .map(({ projectId: _p, ...r }) => ({ ...r, followUp: followUps.get(r.id) ?? null })),
  }
}

export function overviewOf(
  project: ProjectView,
  slice: Slice,
  today: string,
  followUps: ReadonlyMap<string, FollowUpCounts> = new Map(),
) {
  const summary = summaryOf(slice, today)
  return {
    project,
    today,
    period: summary.period,
    health: summary.health,
    nextGate: summary.nextGate,
    gates: gatesSection(slice),
    decisions: decisionsSection(slice.data.adrs),
    technologies: technologiesSection(slice, today),
    findings: findingsSection(slice, today),
    compliance: complianceSection(slice.assessments, today),
    ai: aiSection(slice.data.aiRequests, followUps),
    activity: activityOf(slice).slice(0, ACTIVITY_MAX),
  }
}
