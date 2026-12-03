import { PROJECT_PHASES, type ProjectPhase, type ProjectView } from '../../taxonomy/index.js'
import { HEALTH_LEVELS, HEALTH_ORDER, type HealthLevel } from '../domain/health.js'
import type { PortfolioSort } from '../domain/hub-codes.js'
import type { ProjectSummaryView } from './hub-slice.js'

export interface ProjectListItemView extends ProjectView {
  summary: ProjectSummaryView
}

export interface PortfolioFilter {
  phase?: ProjectPhase
  health?: HealthLevel
}

type Compare = (a: ProjectListItemView, b: ProjectListItemView) => number

const NO_DATE = '9999'

const phaseOk = (filter: PortfolioFilter) => (i: ProjectListItemView) =>
  !filter.phase || i.phase === filter.phase
const healthOk = (filter: PortfolioFilter) => (i: ProjectListItemView) =>
  !filter.health || i.summary.health.level === filter.health

export function matchesPortfolio(filter: PortfolioFilter): (i: ProjectListItemView) => boolean {
  const phase = phaseOk(filter)
  const health = healthOk(filter)
  return (i) => phase(i) && health(i)
}

/** 묶음 수: 단계 수는 건강 조건만, 건강 수는 단계 조건만 적용한다(고르면 바뀔 수를 미리 보인다) */
export function portfolioFacets(all: readonly ProjectListItemView[], filter: PortfolioFilter) {
  const byHealth = all.filter(healthOk(filter))
  const byPhase = all.filter(phaseOk(filter))
  return {
    phase: Object.fromEntries(
      PROJECT_PHASES.map((p) => [p, byHealth.filter((i) => i.phase === p).length]),
    ) as Record<ProjectPhase, number>,
    health: Object.fromEntries(
      HEALTH_LEVELS.map((h) => [h, byPhase.filter((i) => i.summary.health.level === h).length]),
    ) as Record<HealthLevel, number>,
  }
}

const byName: Compare = (a, b) => a.name.localeCompare(b.name, 'ko')
const byRecent: Compare = (a, b) =>
  (b.summary.lastActivityAt ?? '').localeCompare(a.summary.lastActivityAt ?? '')
const activeFirst: Compare = (a, b) => Number(a.status === 'closed') - Number(b.status === 'closed')
const byHealth: Compare = (a, b) =>
  HEALTH_ORDER[a.summary.health.level] - HEALTH_ORDER[b.summary.health.level] ||
  b.summary.health.signals.length - a.summary.health.signals.length
const byNextGateDue: Compare = (a, b) =>
  (a.summary.nextGate?.dueOn ?? NO_DATE).localeCompare(b.summary.nextGate?.dueOn ?? NO_DATE)
const byEnds: Compare = (a, b) => (a.endsOn ?? NO_DATE).localeCompare(b.endsOn ?? NO_DATE)

const chain =
  (...compares: Compare[]): Compare =>
  (a, b) => {
    for (const compare of compares) {
      const order = compare(a, b)
      if (order !== 0) return order
    }
    return 0
  }

export function portfolioComparator(sort: PortfolioSort): Compare {
  switch (sort) {
    case 'name':
      return byName
    case 'activity':
      return chain(byRecent, byName)
    case 'ends':
      return chain(activeFirst, byEnds, byName)
    case 'health':
      return chain(activeFirst, byHealth, byNextGateDue, byRecent, byName)
    default: {
      const unknown: never = sort
      throw new Error(`unknown sort ${String(unknown)}`)
    }
  }
}
