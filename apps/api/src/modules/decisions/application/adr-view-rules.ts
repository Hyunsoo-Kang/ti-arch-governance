import type { AdrBody } from '../domain/adr-body.js'
import { type AdrProblem, adrReadiness } from '../domain/readiness.js'
import type {
  ConflictView,
  GroundState,
  GroundView,
  Ref,
  SupersedeStatus,
  SupersedeView,
} from './adr-view-types.js'

export function refsOf(
  ids: readonly string[],
  resolved: ReadonlyMap<string, { id: string; name: string }>,
  unknown: string,
): Ref[] {
  return ids.map((id) => ({ id: resolved.get(id)?.id ?? id, name: resolved.get(id)?.name ?? unknown }))
}

export function readinessOf(
  title: string,
  body: AdrBody,
  grounds: readonly GroundView[],
  supersedes: readonly SupersedeView[],
  conflicts: readonly ConflictView[],
): AdrProblem[] {
  return adrReadiness({
    title,
    body,
    groundsCount: grounds.length,
    supersedes: supersedes.map((x) => ({ code: x.code, approved: x.status === 'approved' })),
    conflicts: conflicts.map((c) => c.citation),
  })
}

export function groundStateOf(lifecycle: string, pinnedStatus: string | undefined): GroundState {
  if (lifecycle === 'deprecated' || pinnedStatus === 'deprecated') return 'deprecated'
  if (pinnedStatus === 'superseded') return 'superseded'
  return 'current'
}

export function supersedeStatusOf(
  superseded: boolean,
  target: { lifecycle: string; approvedVersionNo: number | null },
): SupersedeStatus {
  if (superseded) return 'superseded_by'
  if (target.lifecycle === 'deprecated') return 'deprecated'
  return target.approvedVersionNo ? 'approved' : 'draft'
}

/** 재검토 필요 원인(FR-018): 개정·폐기된 근거 */
export function needsReviewCauses(
  grounds: readonly GroundView[],
  supersedes: readonly SupersedeView[],
): string[] {
  const seen = new Set<string>()
  const fromGrounds = grounds.flatMap((g) => {
    if (g.state === 'current' && !(g.latestVersionNo && g.latestVersionNo > g.versionNo)) return []
    if (seen.has(g.code)) return []
    seen.add(g.code)
    const kind = g.kind === 'principle' ? '근거 원칙' : '근거 기준선'
    return [
      g.state === 'deprecated'
        ? `${kind} ${g.code}이 폐기됨`
        : `${kind} ${g.code}이 v${g.latestVersionNo ?? g.versionNo}로 개정됨`,
    ]
  })
  const fromSupersedes = supersedes
    .filter((x) => x.status === 'superseded_by' || x.status === 'deprecated')
    .map((x) => `대체 대상 ${x.code}의 상태가 바뀜`)
  return [...fromGrounds, ...fromSupersedes]
}
