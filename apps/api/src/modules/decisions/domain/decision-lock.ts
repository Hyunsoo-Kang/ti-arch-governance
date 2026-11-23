import { DomainError } from '../../../shared/errors/domain-error.js'
import type { AdrBody } from './adr-body.js'

/**
 * 개정 초안에서는 결정으로 고른 대안(번호)과 그 대안 이름을 바꿀 수 없다(004 FR-014, research D13).
 * 결정이 바뀌면 새 ADR로 대체해야 한다. 직전 승인본에 결정이 없으면(이론상) 제한하지 않는다.
 */
export function checkDecisionLock(approved: AdrBody | null, next: AdrBody): void {
  const locked = approved?.decision
  if (!approved || !locked) return
  const before = approved.options.find((o) => o.no === locked.optionNo)
  const after = next.options.find((o) => o.no === next.decision?.optionNo)
  if (next.decision?.optionNo !== locked.optionNo || !after || after.name !== before?.name)
    throw new DomainError('decision-locked', '개정에서는 결정을 바꿀 수 없음', {
      errors: [
        {
          field: 'decision.optionKey',
          message: '개정에서는 결정으로 고른 대안을 바꿀 수 없습니다. 결정을 바꾸려면 새 ADR로 대체하세요',
        },
      ],
    })
}
