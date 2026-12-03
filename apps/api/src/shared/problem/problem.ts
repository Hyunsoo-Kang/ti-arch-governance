import type { ErrorCode, FieldError } from '../errors/domain-error.js'

export interface Problem {
  type: string
  title: string
  status: number
  detail?: string
  traceId: string
  errors?: FieldError[]
  [key: string]: unknown
}

const catalog: Record<ErrorCode | 'internal', { status: number; title: string }> = {
  validation: { status: 400, title: '입력값을 확인해 주세요' },
  'invalid-code': { status: 400, title: '인증 코드가 일치하지 않습니다' },
  'code-expired': { status: 400, title: '인증 코드가 만료되었습니다' },
  'code-locked': { status: 400, title: '입력 횟수를 초과했습니다' },
  'code-unavailable': { status: 400, title: '사용할 수 없는 인증 코드입니다' },
  unauthenticated: { status: 401, title: '로그인이 필요합니다' },
  forbidden: { status: 403, title: '권한이 없습니다' },
  'origin-not-allowed': { status: 403, title: '허용되지 않은 출처의 요청입니다' },
  'domain-not-allowed': { status: 403, title: '회사 이메일로만 가입할 수 있습니다' },
  'user-inactive': { status: 403, title: '비활성화된 사용자입니다' },
  'not-found': { status: 404, title: '대상을 찾을 수 없습니다' },
  'not-registered': { status: 404, title: '가입되지 않은 이메일입니다' },
  conflict: { status: 409, title: '다른 사용자가 먼저 변경했습니다. 새로 고친 뒤 다시 시도해 주세요' },
  'already-registered': { status: 409, title: '이미 가입된 이메일입니다. 로그인해 주세요' },
  'no-active-challenge': { status: 409, title: '이 이메일로 요청된 인증 코드가 없습니다' },
  'last-admin': { status: 409, title: '최소 1명의 관리자가 필요합니다' },
  'role-duplicate': { status: 409, title: '이미 같은 역할이 부여되어 있습니다' },
  'term-in-use': { status: 409, title: '산출물에 쓰인 분류는 삭제할 수 없습니다. 사용 중지해 주세요' },
  'immutable-version': { status: 409, title: '승인된 버전은 수정할 수 없습니다' },
  'invalid-reference': { status: 409, title: '참조할 수 없는 대상입니다' },
  'phone-missing': { status: 409, title: '등록된 휴대폰 번호가 없습니다. 관리자에게 문의해 주세요' },
  'no-reviewer': { status: 409, title: '검토할 수 있는 아키텍트가 없습니다' },
  'unresolved-comments': { status: 409, title: '해결되지 않은 댓글이 있습니다. 확인 후 승인해 주세요' },
  'technology-exists': { status: 409, title: '같은 이름의 기술이 이미 있습니다' },
  'technology-relation-invalid': { status: 409, title: '둘 수 없는 기술 관계입니다' },
  'reviewer-requirement': { status: 422, title: '검토자 요건을 채워 주세요' },
  'proposal-not-owned': { status: 403, title: '제안은 아키텍트가 넘겨받은 뒤 검토를 요청할 수 있습니다' },
  'baseline-exception-required': { status: 422, title: '기준선과 어긋나 예외 사유가 필요합니다' },
  'baseline-conflict-changed': { status: 409, title: '기준선 대비 결과가 바뀌었습니다' },
  'decision-locked': { status: 422, title: '개정에서는 결정을 바꿀 수 없습니다' },
  'invalid-supersede': { status: 422, title: '대체할 수 없는 ADR입니다' },
  'system-exists': { status: 409, title: '같은 이름의 시스템이 이미 있습니다' },
  incomplete: { status: 422, title: '검토를 요청하려면 필요한 내용을 채워 주세요' },
  'grounds-scope': { status: 422, title: '근거 원칙의 적용 범위가 기준선 범위를 덮지 않습니다' },
  'item-overlap': { status: 422, title: '같은 기술의 버전 범위가 겹치는 항목이 있습니다' },
  'sunset-date': { status: 422, title: '퇴출 예정 항목의 퇴출 기한을 확인해 주세요' },
  'override-overlap': { status: 422, title: '기반 항목 하나를 여러 항목이 재정의하고 있습니다' },
  'not-your-turn': { status: 409, title: '앞 단계 결재가 끝난 뒤에 결정할 수 있습니다' },
  'stage-unfilled': { status: 422, title: '결재선 단계마다 결재자를 지정해 주세요' },
  'stage-reviewer-invalid': { status: 422, title: '이 단계를 맡을 수 없는 결재자입니다' },
  'stage-reviewer-ineligible': {
    status: 409,
    title: '결재자가 자격을 잃었습니다. 결재자를 다시 지정해 주세요',
  },
  'grounds-retired': { status: 422, title: '근거 중 대체·폐기된 산출물이 있습니다' },
  'result-invalid': { status: 422, title: '리뷰 결과를 확인해 주세요' },
  'review-exists': { status: 409, title: '이 회차·게이트의 리뷰가 이미 있습니다' },
  'not-ready': { status: 422, title: '결재를 요청하려면 필요한 내용을 채워 주세요' },
  'self-check-locked': {
    status: 409,
    title: '자가 점검을 제출해 더는 고칠 수 없습니다. 보완 요청을 받은 뒤 고쳐 주세요',
  },
  'self-check-pending': { status: 409, title: '수행팀이 자가 점검을 제출한 뒤에 판정할 수 있습니다' },
  'assessment-stale': {
    status: 409,
    title: '결재 요청 이후 기준선 대조 결과가 바뀌었습니다. 평가 담당에게 돌려보냈습니다',
  },
  'ai-disabled': { status: 503, title: 'AI 기능이 꺼져 있습니다. 기존 권고는 계속 볼 수 있습니다' },
  'ai-quota-exceeded': { status: 429, title: '오늘 AI 요청 한도를 모두 썼습니다' },
  'ai-busy': { status: 409, title: '앞 질문의 답이 끝난 뒤 보낼 수 있습니다' },
  'ai-unavailable': { status: 503, title: 'AI 제공자를 지금 쓸 수 없습니다. 잠시 후 다시 시도해 주세요' },
  'storage-unavailable': { status: 503, title: '파일 저장소를 사용할 수 없습니다' },
  'attachment-rejected': { status: 422, title: '올릴 수 없는 파일입니다' },
  'scope-required': { status: 409, title: '범위 확인을 기다리는 요청이 아닙니다' },
  'rate-limited': { status: 429, title: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요' },
  internal: { status: 500, title: '일시적인 오류가 발생했습니다' },
}

export function toProblem(
  code: ErrorCode | 'internal',
  traceId: string,
  extra: { detail?: string; errors?: FieldError[]; data?: Record<string, unknown> } = {},
): Problem {
  const entry = catalog[code]
  return {
    type: `/problems/${code}`,
    title: entry.title,
    status: entry.status,
    traceId,
    ...(extra.detail ? { detail: extra.detail } : {}),
    ...(extra.errors ? { errors: extra.errors } : {}),
    ...(extra.data ?? {}),
  }
}
