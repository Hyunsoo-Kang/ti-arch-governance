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
export type RequestFailure = 'timeout' | 'provider_error' | 'invalid_output'
export type RequestKind = 'advice' | 'draft_check'

const NEXT: Record<RequestStatus, readonly RequestStatus[]> = {
  queued: ['scoping', 'researching', 'failed'],
  scoping: ['awaiting_scope', 'failed'],
  awaiting_scope: ['researching', 'canceled'],
  researching: ['verifying', 'failed'],
  verifying: ['completed', 'failed'],
  completed: [],
  failed: [],
  canceled: [],
}

export const canMove = (from: RequestStatus, to: RequestStatus): boolean => NEXT[from].includes(to)

export function move(from: RequestStatus, to: RequestStatus): RequestStatus {
  if (!canMove(from, to)) throw new Error(`요청 상태를 ${from}에서 ${to}로 바꿀 수 없다`)
  return to
}

/** 에이전트가 도는 상태(멈추면 시간 초과 대상). 사람 확인 대기는 제외 */
export const isRunning = (status: RequestStatus): boolean =>
  status === 'queued' || status === 'scoping' || status === 'researching' || status === 'verifying'

export const isFinished = (status: RequestStatus): boolean =>
  status === 'completed' || status === 'failed' || status === 'canceled'

/** 마지막 진행 기록 뒤 이만큼 지나면 읽을 때 failed(timeout)으로 본다(research R3) */
export const STALL_MS = 5 * 60_000

export const isStalled = (status: RequestStatus, lastProgressAt: Date, now: Date): boolean =>
  isRunning(status) && now.getTime() - lastProgressAt.getTime() > STALL_MS

/** 요구사항 한도(data-model AiRequest.requirement_text) */
export const REQUIREMENT_MAX = 30_000
/** 같은 입력을 이 안에 다시 요청하면 직전 결과를 돌려준다(research R11) */
export const REUSE_WINDOW_MS = 10 * 60_000

export const displayId = (id: string): string => `AI-${id.replaceAll('-', '').slice(-8)}`
