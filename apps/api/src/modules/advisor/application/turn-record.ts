import type { ChatTurnStatus } from '../domain/chat-turn.js'
import type { Provider } from '../domain/provider.js'
import type { Redactions } from '../domain/redaction.js'
import type { FeedbackRating, RequestFailure } from '../domain/request.js'
import type { ContextChip } from './chat-context.js'
import type { StoredChatAnswer, TechnologyFact } from './chat-verifier.js'

/**
 * 응용 계층이 다루는 대화 질문 한 건(헌장 설계 원칙 6). 저장소가 DB 행을 바꿔 넘긴다 — JSON 열(문맥 칩·답변·기술 판정)은
 * 이미 형식이 확인된 값이다.
 */
export interface TurnRecord {
  id: string
  conversationId: string
  ownerId: string
  seq: number
  status: ChatTurnStatus
  failure: RequestFailure | null
  questionText: string
  redactions: Partial<Redactions>
  context: ContextChip[]
  answerText: string
  answer: StoredChatAnswer | null
  technologyFacts: TechnologyFact[]
  provider: Provider | null
  model: string | null
  fallbackUsed: boolean
  limitReached: boolean
  verifiedRate: number | null
  removedCitations: number
  feedback: FeedbackRating | null
  stopRequestedAt: Date | null
  startedAt: Date
  finishedAt: Date | null
  createdAt: Date
}
