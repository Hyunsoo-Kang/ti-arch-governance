import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { EndedChatTurnStatus } from '../domain/chat-turn.js'
import type { Provider } from '../domain/provider.js'
import type { FeedbackRating, RequestFailure } from '../domain/request.js'
import type { Redactions } from '../domain/redaction.js'
import type { ToolCallRecord } from '../application/tools/tool-kit.js'
import type { ToolCallEntry } from '../domain/request-record.js'
import { toolCallEntry, toolCallRow, toolCallSelect } from './tool-call-row.js'
import { readList, readTagged } from '../../../shared/json/stored.js'
import type { ContextChip } from '../application/chat-context.js'
import type { StoredChatAnswer, TechnologyFact } from '../application/chat-verifier.js'
import type { TurnRecord } from '../application/turn-record.js'

const turnSelect = {
  id: true,
  conversationId: true,
  ownerId: true,
  seq: true,
  status: true,
  failure: true,
  questionText: true,
  redactions: true,
  context: true,
  answerText: true,
  answer: true,
  technologyFacts: true,
  provider: true,
  model: true,
  fallbackUsed: true,
  limitReached: true,
  verifiedRate: true,
  removedCitations: true,
  feedback: true,
  stopRequestedAt: true,
  startedAt: true,
  finishedAt: true,
  createdAt: true,
} as const satisfies Prisma.AiChatTurnSelect

type Row = Prisma.AiChatTurnGetPayload<{ select: typeof turnSelect }>

/** DB 행 → 응용 모델. JSON 열은 여기서 한 번 확인한다(답변은 형식 태그까지) */
function toRecord(row: Row): TurnRecord {
  return {
    ...row,
    redactions: row.redactions as Partial<Redactions>,
    context: readList<ContextChip>(row.context, '문맥 칩'),
    answer: row.answer === null ? null : readTagged<StoredChatAnswer>(row.answer, 'chat@1'),
    technologyFacts: readList<TechnologyFact>(row.technologyFacts, '기술 판정'),
  }
}

export interface NewTurn {
  conversationId: string | null
  ownerId: string
  title: string
  questionText: string
  redactions: Redactions
  context: ContextChip[]
  promptVersion: string
}

/** 질문을 끝내며 함께 쓰는 값(답·판정 사실·실행 메타 또는 실패) */
export interface TurnEnding {
  failure?: RequestFailure
  answerText?: string
  answer?: StoredChatAnswer
  technologyFacts?: TechnologyFact[]
  provider?: Provider
  model?: string
  fallbackUsed?: boolean
  limitReached?: boolean
  verifiedRate?: number | null
  removedCitations?: number
}

/** 채팅 대화·질문과 그 조사 기록(data-model AiConversation·AiChatTurn) */
@Injectable()
export class ChatStore {
  constructor(@Inject(Database) private readonly db: Database) {}

  conversation(id: string) {
    return this.db.client.aiConversation.findUnique({ where: { id } })
  }

  conversations(ownerId: string, limit: number, before: Date | null) {
    return this.db.client.aiConversation.findMany({
      where: { ownerId, archivedAt: null, ...(before ? { lastTurnAt: { lt: before } } : {}) },
      orderBy: { lastTurnAt: 'desc' },
      take: limit,
      include: { turns: { where: { status: 'streaming' }, select: { id: true, startedAt: true } } },
    })
  }

  async archive(id: string): Promise<boolean> {
    const moved = await this.db.client.aiConversation.updateMany({
      where: { id, archivedAt: null },
      data: { archivedAt: new Date() },
    })
    return moved.count === 1
  }

  /** 대화를 만들거나 이어서 질문 행을 만든다. 같은 대화 진행 중 질문은 부분 유일 인덱스가 막는다(P2002) */
  async createTurn(data: NewTurn): Promise<TurnRecord> {
    return this.db.transaction(async () => {
      const now = new Date()
      const conversation = data.conversationId
        ? await this.db.client.aiConversation.update({
            where: { id: data.conversationId },
            data: { turnCount: { increment: 1 }, lastTurnAt: now },
          })
        : await this.db.client.aiConversation.create({
            data: { ownerId: data.ownerId, title: data.title, turnCount: 1, lastTurnAt: now },
          })
      const row = await this.db.client.aiChatTurn.create({
        data: {
          conversationId: conversation.id,
          ownerId: data.ownerId,
          seq: conversation.turnCount,
          questionText: data.questionText,
          redactions: data.redactions,
          context: data.context as unknown as Prisma.InputJsonArray,
          promptVersion: data.promptVersion,
        },
        select: turnSelect,
      })
      return toRecord(row)
    })
  }

  async turn(id: string): Promise<TurnRecord | null> {
    const row = await this.db.client.aiChatTurn.findUnique({ where: { id }, select: turnSelect })
    return row ? toRecord(row) : null
  }

  async turns(conversationId: string): Promise<TurnRecord[]> {
    const rows = await this.db.client.aiChatTurn.findMany({
      where: { conversationId },
      orderBy: { seq: 'asc' },
      select: turnSelect,
    })
    return rows.map(toRecord)
  }

  countSince(ownerId: string, since: Date): Promise<number> {
    return this.db.client.aiChatTurn.count({ where: { ownerId, createdAt: { gte: since } } })
  }

  /** 시간 초과로 볼 것은 빼고 센다 */
  streamingCount(ownerId: string, startedAfter: Date): Promise<number> {
    return this.db.client.aiChatTurn.count({
      where: { ownerId, status: 'streaming', startedAt: { gt: startedAfter } },
    })
  }

  async saveDraftText(id: string, answerText: string): Promise<void> {
    await this.db.client.aiChatTurn.updateMany({ where: { id, status: 'streaming' }, data: { answerText } })
  }

  async requestStop(id: string): Promise<void> {
    await this.db.client.aiChatTurn.updateMany({
      where: { id, status: 'streaming', stopRequestedAt: null },
      data: { stopRequestedAt: new Date() },
    })
  }

  async stopRequested(id: string): Promise<boolean> {
    const row = await this.db.client.aiChatTurn.findUnique({
      where: { id },
      select: { stopRequestedAt: true },
    })
    return Boolean(row?.stopRequestedAt)
  }

  /** streaming에서만 끝낸다(이미 끝났으면 false) */
  async finishTurn(id: string, status: EndedChatTurnStatus, ending: TurnEnding): Promise<boolean> {
    const { answer, technologyFacts, ...rest } = ending
    const moved = await this.db.client.aiChatTurn.updateMany({
      where: { id, status: 'streaming' },
      data: {
        ...rest,
        ...(answer === undefined ? {} : { answer: answer as unknown as Prisma.InputJsonObject }),
        ...(technologyFacts === undefined
          ? {}
          : { technologyFacts: technologyFacts as unknown as Prisma.InputJsonArray }),
        status,
        finishedAt: new Date(),
      },
    })
    return moved.count === 1
  }

  async feedback(id: string, feedback: FeedbackRating | null): Promise<void> {
    await this.db.client.aiChatTurn.update({ where: { id }, data: { feedback } })
  }

  async addToolCall(turnId: string, seq: number, call: ToolCallRecord): Promise<void> {
    await this.db.client.aiToolCall.create({ data: { turnId, seq, phase: 'chat', ...toolCallRow(call) } })
  }

  async toolCalls(turnId: string): Promise<ToolCallEntry[]> {
    const rows = await this.db.client.aiToolCall.findMany({
      where: { turnId },
      orderBy: { seq: 'asc' },
      select: toolCallSelect,
    })
    return rows.map(toolCallEntry)
  }

  /** 대화 전체의 도구 결과(채팅 인용 검증의 seen, research R5) */
  async conversationSeen(conversationId: string): Promise<Set<string>> {
    const rows = await this.db.client.aiToolCall.findMany({
      where: { turn: { conversationId } },
      select: { returnedCitations: true },
    })
    return new Set(rows.flatMap((r) => r.returnedCitations))
  }
}
