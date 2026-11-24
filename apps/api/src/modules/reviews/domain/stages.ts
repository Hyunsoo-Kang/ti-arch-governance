import type { ArchitectArea } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'

/**
 * 단계(순차) 결재(ADR-0022). 결재선 틀의 한 단계와 그 단계 결재자 요건.
 * area가 null이면 영역 무관 아키텍트다. 부문은 프로필이 정한다(리뷰: 시스템 소속 부문).
 */
export interface ApprovalStage {
  order: number
  name: string
  area: ArchitectArea | null
}

export interface StagedReviewer {
  userId: string
  stage: number
  decision: 'pending' | 'approved' | 'rejected'
  removed: boolean
}

/** 결정 대기 중인 가장 작은 단계. 모두 결정됐으면 null */
export function currentStage(reviewers: readonly StagedReviewer[]): number | null {
  const pending = reviewers.filter((r) => !r.removed && r.decision === 'pending').map((r) => r.stage)
  return pending.length === 0 ? null : Math.min(...pending)
}

/** 단계 지정이 결재선 틀과 맞는지: 단계마다 정확히 1명, 한 사람은 한 단계 */
export function checkStageAssignment(
  stages: readonly ApprovalStage[],
  assignment: readonly { order: number; userId: string }[],
): void {
  const unfilled = stages.filter((s) => assignment.filter((a) => a.order === s.order).length !== 1)
  if (unfilled.length > 0)
    throw new DomainError(
      'stage-unfilled',
      `결재자를 지정하지 않은 단계: ${unfilled.map((s) => s.name).join(', ')}`,
      {
        data: { stages: unfilled.map((s) => s.order) },
      },
    )
  if (assignment.some((a) => !stages.some((s) => s.order === a.order)))
    throw new DomainError('stage-reviewer-invalid', '결재선에 없는 단계')
  const users = assignment.map((a) => a.userId)
  if (new Set(users).size !== users.length)
    throw new DomainError('stage-reviewer-invalid', '한 사람은 한 단계만 맡을 수 있음')
}

/** 이 사람이 지금 결정할 차례인지 */
export function checkTurn(reviewers: readonly StagedReviewer[], userId: string): StagedReviewer {
  const me = reviewers.find((r) => r.userId === userId && !r.removed)
  if (!me || me.decision !== 'pending') throw new DomainError('forbidden', '지정 결재자가 아님')
  if (currentStage(reviewers) !== me.stage) throw new DomainError('not-your-turn', '앞 단계 결재 대기 중')
  return me
}

/** 마지막 단계 결재자인지 */
export function isFinalStage(reviewers: readonly StagedReviewer[], stage: number): boolean {
  return Math.max(...reviewers.filter((r) => !r.removed).map((r) => r.stage)) === stage
}
