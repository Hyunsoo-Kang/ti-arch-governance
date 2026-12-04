import { REASON_MIN as CLEAR_COMMENT_MIN } from '@tig/rules'
import { DomainError } from '../../../shared/errors/domain-error.js'

/** 재검토 완료 의견 최소 길이(모든 산출물 공통, FR-037) */

/** 재검토 완료 의견을 다듬어 돌려준다. field는 그 엔드포인트 계약의 필드 이름(reason·comment) */
export function checkClearComment(text: string, field: 'reason' | 'comment'): string {
  const trimmed = text.trim()
  if (trimmed.length < CLEAR_COMMENT_MIN)
    throw new DomainError('validation', '의견이 너무 짧음', {
      errors: [{ field, message: `의견을 ${CLEAR_COMMENT_MIN}자 이상 적어 주세요` }],
    })
  return trimmed
}

export { CLEAR_COMMENT_MIN }
