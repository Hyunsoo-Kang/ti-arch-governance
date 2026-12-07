import { DomainError } from '../../../shared/errors/domain-error.js'

export interface SupersedeTarget {
  code: string
  /** 승인본이 있고 산출물이 활성인가 */
  approved: boolean
  /** 이미 다른 ADR로 대체되었는가 */
  superseded: boolean
}

/**
 * ADR 대체는 세 곳에 남는다(마이그레이션 없이 합치지 않는다, specs/026):
 * 1. 대체하는 ADR 버전의 artifact_reference(relation='supersedes') — 작성 중 선언·순환 검사용 사슬
 * 2. 대체된 ADR의 adr.superseded_by_artifact_id — 대체하는 ADR이 승인될 때 써지는 '지금 대체되었는가'의 원천
 * 3. artifact_version.status='superseded'(+ supersedes_version_id) — 한 산출물 안에서 옛 승인본이 새 승인본으로
 *    바뀐 것(개정). ADR 사이 대체와는 다른 개념이다
 * '대체되었는가'를 읽는 곳은 모두 2를 이 함수로 읽는다.
 */
export function isSuperseded(adr: { supersededByArtifactId: string | null } | null | undefined): boolean {
  return Boolean(adr?.supersededByArtifactId)
}

export const SUPERSEDES_MAX = 5

function invalid(message: string): DomainError {
  return new DomainError('invalid-supersede', message, { errors: [{ field: 'supersedes', message }] })
}

/**
 * 대체할 ADR 규칙(004 FR-016, research D7): 자기 자신·승인 상태가 아닌 ADR·이미 대체된 ADR·대체 사슬상 순환은 안 된다.
 * `supersededBy(code)`는 그 ADR이 대체했던(=그 ADR 뒤에 있는) ADR 코드 목록이다.
 */
export function checkSupersedes(
  own: string,
  targets: readonly SupersedeTarget[],
  supersededBy: (code: string) => readonly string[],
): void {
  if (targets.length > SUPERSEDES_MAX) throw invalid(`대체할 ADR은 ${SUPERSEDES_MAX}개까지입니다`)
  for (const target of targets) {
    const problem = supersedeProblem(own, target, supersededBy)
    if (problem) throw invalid(problem)
  }
}

/** 후보 목록처럼 오류 대신 가부만 필요할 때: checkSupersedes와 같은 대상별 규칙이다 */
export function canSupersede(
  own: string,
  target: SupersedeTarget,
  supersededBy: (code: string) => readonly string[],
): boolean {
  return supersedeProblem(own, target, supersededBy) === null
}

function supersedeProblem(
  own: string,
  target: SupersedeTarget,
  supersededBy: (code: string) => readonly string[],
): string | null {
  if (target.code === own) return '자기 자신은 대체할 수 없습니다'
  if (!target.approved) return `${target.code}는 승인된 ADR이 아닙니다`
  if (target.superseded) return `${target.code}는 이미 다른 ADR로 대체되었습니다`
  if (reaches(target.code, own, supersededBy)) return `${target.code}를 대체하면 대체 관계가 순환합니다`
  return null
}

/** from이 대체했던 ADR을 따라가 target에 닿는가 */
function reaches(from: string, target: string, next: (code: string) => readonly string[]): boolean {
  const stack = [...next(from)]
  const seen = new Set<string>()
  while (stack.length > 0) {
    const code = stack.pop() as string
    if (code === target) return true
    if (seen.has(code)) continue
    seen.add(code)
    stack.push(...next(code))
  }
  return false
}
