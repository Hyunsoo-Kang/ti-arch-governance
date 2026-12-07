import type { DivisionCode } from '../../../shared/authz/index.js'
import { principleScopeOf } from '../../principles/index.js'
import { coversScope, scopeDivisions } from '../domain/baseline-body.js'

/**
 * 원칙 범위가 기준선 범위를 덮는지(FR-008). 근거 검증·후보·준비도가 같은 규칙을 따라야 해 한곳에 둔다.
 * 원칙 본문을 읽을 수 없으면 덮지 않는 것으로 본다 — 깨진 근거를 통과시키지 않는다.
 */
export function principleCovers(principleBody: unknown, baselineScope: readonly DivisionCode[]): boolean {
  const scope = principleScopeOf(principleBody)
  return scope !== null && coversScope(scopeDivisions(scope), baselineScope)
}
