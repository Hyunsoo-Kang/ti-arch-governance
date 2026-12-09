import type { ArchitectArea } from '../../../shared/authz/index.js'
import type { RequestStage, StoredAdvice } from './advice.js'
import type { ProposedScope } from './proposed-scope.js'
import type { Redactions } from './redaction.js'
import type { FeedbackRating, RequestFailure, RequestKind, RequestStatus } from './request.js'

/**
 * 응용 계층이 다루는 AI 요청(헌장 설계 원칙 6). 저장소가 DB 행을 이 모양으로 바꿔 넘긴다 — JSON 열은 여기서 이미
 * 형식이 확인된 값이고, 테이블 열이 바뀌어도 바뀌는 곳은 저장소의 변환 하나다.
 */
export interface RequestRecord {
  id: string
  kind: RequestKind
  requesterId: string
  status: RequestStatus
  failure: RequestFailure | null
  requirementText: string
  redactions: Partial<Redactions>
  divisionId: string | null
  projectId: string | null
  systemId: string | null
  areas: ArchitectArea[]
  /** 047 사전영업/RFP, 054 제안 초안 */
  stage: RequestStage
  basedOnId: string | null
  proposedScope: ProposedScope | null
  targetVersionId: string | null
  inputHash: string
  regenerateOfId: string | null
  provider: string | null
  model: string | null
  promptVersion: string
  fallbackUsed: boolean
  toolCallCount: number
  limitReached: boolean
  groundsAsOf: Date | null
  excludedByPolicy: number
  lastProgressAt: Date
  startedAt: Date | null
  finishedAt: Date | null
  createdAt: Date
  feedback: FeedbackRating | null
  feedbackComment: string | null
  division: { code: string; name: string } | null
  project: { id: string; code: string; name: string; status: string; division: { code: string } } | null
  system: { id: string; name: string } | null
  /** 047 현행 시스템(순서대로) */
  systems: { id: string; name: string }[]
  /** 047 이어간 사전영업 요청 */
  basedOn: {
    id: string
    stage: RequestStage
    status: RequestStatus
    requirementText: string
    advice: StoredAdvice | null
  } | null
  /** 초안 점검 대상 */
  target: { code: string; versionNo: number } | null
  advice: {
    body: StoredAdvice
    citationTotal: number
    citationVerified: number
    citationRemoved: number
  } | null
}

/** 에이전트 도구 호출 기록(ai_tool_call). args는 도구마다 모양이 달라 그대로 둔다(화면은 toolInputOf로 읽는다) */
export interface ToolCallEntry {
  seq: number
  phase: 'scoping' | 'research' | 'chat' | 'proposal'
  tool: string
  args: unknown
  returnedCitations: string[]
  excludedByPolicy: number
  truncated: boolean
  durationMs: number
  error: string | null
}

export interface StoredFindingCitation {
  ref: string
  verdict: string
  title?: string
}

/** 초안 점검 지적(ai_draft_finding) */
export interface DraftFindingRecord {
  seq: number
  category: 'baseline_conflict' | 'missing_ground' | 'weak_answer' | 'design_mismatch' | 'weak_alternatives'
  source: 'system' | 'ai'
  location: string
  message: string
  citations: StoredFindingCitation[]
  suggestedGround: string | null
  resolution: 'open' | 'applied' | 'dismissed'
}

/** 초안 버전의 마지막 완료 점검 */
export interface LastCheckRecord {
  requestId: string
  finishedAt: Date | null
  openFindings: number
}
