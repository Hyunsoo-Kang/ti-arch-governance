import { AI_REQUIREMENT_MAX as REQUIREMENT_MAX } from '@tig/rules'
/** 요청 상태 전이(data-model AiRequest.status 상태도) */

export const REQUEST_STATUSES = [
  'queued',
  'scoping',
  'awaiting_scope',
  'researching',
  'verifying',
  'completed',
  'failed',
  'canceled',
] as const
export type RequestStatus = (typeof REQUEST_STATUSES)[number]

export const REQUEST_FAILURES = ['timeout', 'provider_error', 'invalid_output'] as const
export type RequestFailure = (typeof REQUEST_FAILURES)[number]

export const REQUEST_KINDS = ['advice', 'draft_check'] as const
export type RequestKind = (typeof REQUEST_KINDS)[number]

export const FEEDBACK_RATINGS = ['helpful', 'not_helpful'] as const
export type FeedbackRating = (typeof FEEDBACK_RATINGS)[number]

/** 에이전트가 도는 상태(멈추면 시간 초과 대상). 사람 확인 대기는 제외 */
export const RUNNING_STATUSES = [
  'queued',
  'scoping',
  'researching',
  'verifying',
] as const satisfies readonly RequestStatus[]

/** 허용 전이는 이 표 한 곳이다 — 저장소의 상태 변경은 여기서 출발 상태를 얻어 조건부로만 바꾼다 */
const NEXT: Record<RequestStatus, readonly RequestStatus[]> = {
  queued: ['scoping', 'researching', 'failed'],
  // researching: 범위 판정이 확신해 자동 확정한 경우
  scoping: ['awaiting_scope', 'researching', 'failed'],
  // canceled: 요청자 취소 또는 오래 확인 안 한 범위 확인 대기의 만료
  awaiting_scope: ['researching', 'canceled'],
  researching: ['verifying', 'failed'],
  verifying: ['completed', 'failed'],
  completed: [],
  failed: [],
  canceled: [],
}

/** to로 올 수 있는 출발 상태들(표에서 뒤집어 얻는다) */
export const sourcesOf = (to: RequestStatus): RequestStatus[] =>
  REQUEST_STATUSES.filter((from) => NEXT[from].includes(to))

/** 범위 확인 대기를 이만큼 두면 만료(취소)로 본다 — 같은 입력의 새 요청을 막지 않게 */
export const AWAITING_SCOPE_MS = 7 * 24 * 3_600_000

export const isAbandoned = (status: RequestStatus, lastProgressAt: Date, now: Date): boolean =>
  status === 'awaiting_scope' && now.getTime() - lastProgressAt.getTime() > AWAITING_SCOPE_MS

export const canMove = (from: RequestStatus, to: RequestStatus): boolean => NEXT[from].includes(to)

export function move(from: RequestStatus, to: RequestStatus): RequestStatus {
  if (!canMove(from, to)) throw new Error(`요청 상태를 ${from}에서 ${to}로 바꿀 수 없다`)
  return to
}

export const isRunning = (status: RequestStatus): boolean =>
  (RUNNING_STATUSES as readonly RequestStatus[]).includes(status)

/** 마지막 진행 기록 뒤 이만큼 지나면 읽을 때 failed(timeout)으로 본다(research R3) */
export const STALL_MS = 5 * 60_000

export const isStalled = (status: RequestStatus, lastProgressAt: Date, now: Date): boolean =>
  isRunning(status) && now.getTime() - lastProgressAt.getTime() > STALL_MS

/** 요구사항 한도(data-model AiRequest.requirement_text) */
/** 같은 입력을 이 안에 다시 요청하면 직전 결과를 돌려준다(research R11) */
export const REUSE_WINDOW_MS = 10 * 60_000

export const displayId = (id: string): string => `AI-${id.replaceAll('-', '').slice(-8)}`

export { REQUIREMENT_MAX }
