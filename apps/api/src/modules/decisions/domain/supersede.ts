import { DomainError } from '../../../shared/errors/domain-error.js'

export interface SupersedeTarget {
  code: string
  /** 승인본이 있고 산출물이 활성인가 */
  approved: boolean
  /** 이미 다른 ADR로 대체되었는가 */
  superseded: boolean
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
    if (target.code === own) throw invalid('자기 자신은 대체할 수 없습니다')
    if (!target.approved) throw invalid(`${target.code}는 승인된 ADR이 아닙니다`)
    if (target.superseded) throw invalid(`${target.code}는 이미 다른 ADR로 대체되었습니다`)
    if (reaches(target.code, own, supersededBy))
      throw invalid(`${target.code}를 대체하면 대체 관계가 순환합니다`)
  }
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
