import { Inject, Injectable, Logger } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { chatHistory, type PastTurn } from '../domain/chat-history.js'
import { answeredStatus } from '../domain/chat-turn.js'
import { redact } from '../domain/redaction.js'
import { ChatStore } from '../infrastructure/chat.store.js'
import type { TurnRecord } from './turn-record.js'
import { type ContextChip, ChatContexts } from './chat-context.js'
import type { StoredChatAnswer } from './chat-verifier.js'
import type { AgentTool, ChatMessage } from './ports.js'
import { optional } from '../../../shared/errors/missing.js'

const block = (tag: string, body: string) => `<${tag}>\n${body}\n</${tag}>`
const contextBlock = (chip: ContextChip, draft: boolean, body: string) =>
  `<context kind="${chip.kind}" ref="${chip.ref}" draft="${draft}">\n${body}\n</context>`

const answerRefs = (answer: StoredChatAnswer | null): string[] =>
  answer?.blocks.flatMap((b) => b.citations.flatMap((c) => (c.verdict !== 'removed' ? [c.ref] : []))) ?? []

export const turnChips = (turn: TurnRecord): ContextChip[] => turn.context

/** 모델 입력(contracts/chat-agent.md 순서): 요약 → 최근 문답 → 맥락 + 질문 */
@Injectable()
export class ChatMessages {
  private readonly logger = new Logger('chat')

  constructor(
    @Inject(ChatStore) private readonly store: ChatStore,
    @Inject(ChatContexts) private readonly contexts: ChatContexts,
  ) {}

  async build(actor: Subject, turn: TurnRecord, tools: readonly AgentTool[]): Promise<ChatMessage[]> {
    const history = await this.history(turn)
    const blocks = await this.contextBlocks(actor, turn, tools)
    const question = block('question', redact(turn.questionText).text)
    return [
      ...history,
      { role: 'user', text: `${blocks.join('\n')}${blocks.length > 0 ? '\n' : ''}${question}` },
    ]
  }

  private async history(turn: TurnRecord): Promise<ChatMessage[]> {
    const before = (await this.store.turns(turn.conversationId)).filter(
      (t) => t.seq < turn.seq && answeredStatus(t.status),
    )
    const past: PastTurn[] = before.map((t) => ({
      question: redact(t.questionText).text,
      answer: t.answerText,
      citations: answerRefs(t.answer),
    }))
    const history = chatHistory(past)
    const messages: ChatMessage[] = []
    if (history.digest) messages.push({ role: 'user', text: block('history_digest', history.digest) })
    for (const t of history.recent) {
      messages.push({ role: 'user', text: block('question', t.question) })
      messages.push({ role: 'assistant', text: t.answer || '(답 없음)' })
    }
    return messages
  }

  private async contextBlocks(
    actor: Subject,
    turn: TurnRecord,
    tools: readonly AgentTool[],
  ): Promise<string[]> {
    const blocks: string[] = []
    for (const chip of turnChips(turn)) {
      const body = await this.contextBody(actor, chip, tools)
      if (body) blocks.push(contextBlock(chip, chip.draft, body))
    }
    return blocks
  }

  /** 승인 맥락은 조회 도구로 읽어 단계로 보이고 seen에 넣는다(FR-013). 초안은 도구로 읽을 수 없어 본문을 직접 */
  private async contextBody(actor: Subject, chip: ContextChip, tools: readonly AgentTool[]): Promise<string> {
    if (chip.transferBlocked) return ''
    if (chip.draft)
      return (
        (await optional(this.contexts.draftText(actor, chip), this.logger, `초안 맥락 ${chip.ref}`)) ?? ''
      )
    if (!chip.tool) return ''
    const { name, input } = chip.tool
    const tool = tools.find((t) => t.name === name)
    const output = tool ? await optional(tool.execute(input), this.logger, `문맥 칩 ${name}`) : null
    return output ? JSON.stringify(output) : ''
  }
}
