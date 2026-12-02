import { Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Post, Put, Res } from '@nestjs/common'
import {
  ApiExtraModels,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiProduces,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger'
import type { Response } from 'express'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody, ValidQuery } from '../../../shared/http/valid-body.js'
import { chipView, ChatQueries } from '../application/chat.queries.js'
import { type ChatEvent, ChatRunner } from '../application/chat-runner.js'
import { ChatService } from '../application/chat.service.js'
import { BACKGROUND_RUNNER, type BackgroundRunner } from '../application/ports.js'
import { SSE_PING, sseFrame } from './chat-sse.js'
import {
  AskChatDto,
  ChatAnswerEventDto,
  ChatContextChipDto,
  ChatContextQueryDto,
  ChatDeltaEventDto,
  ChatErrorEventDto,
  ChatFeedbackDto,
  ChatStepEventDto,
  ChatTurnDto,
  ChatTurnEventDto,
  ConversationDto,
  ConversationPageDto,
  ListConversationsQueryDto,
} from './dto/chat.dto.js'

const uuid = new ParseUUIDPipe({ exceptionFactory: () => new DomainError('not-found', '없음') })
/** 중간 장비가 조용한 연결을 끊지 않게(ADR-0025) */
const PING_MS = 15_000

/** 모든 화면의 AI 채팅(008). 질문 접수는 응답을 SSE로 흘린다(research R1, ADR-0025) */
@ApiTags('chat')
@ApiExtraModels(ChatTurnEventDto, ChatStepEventDto, ChatDeltaEventDto, ChatAnswerEventDto, ChatErrorEventDto)
@Controller('chat')
export class ChatController {
  constructor(
    @Inject(ChatService) private readonly chat: ChatService,
    @Inject(ChatQueries) private readonly queries: ChatQueries,
    @Inject(ChatRunner) private readonly runner: ChatRunner,
    @Inject(BACKGROUND_RUNNER) private readonly background: BackgroundRunner,
  ) {}

  @Post('turns')
  @ApiProduces('text/event-stream')
  @ApiOkResponse({
    description:
      'SSE: turn → step·delta → answer 또는 error. 15초마다 ": ping". 끊겨도 서버는 끝까지 만들고 저장한다(GET /chat/turns/{id}로 이어 보기)',
    content: {
      'text/event-stream': {
        schema: {
          oneOf: [
            ChatTurnEventDto,
            ChatStepEventDto,
            ChatDeltaEventDto,
            ChatAnswerEventDto,
            ChatErrorEventDto,
          ].map((m) => ({ $ref: getSchemaPath(m) })),
        },
      },
    },
  })
  @ApiProblems(400, 401, 404, 409, 429, 503)
  async ask(
    @CurrentSubject() subject: Subject,
    @ValidBody(AskChatDto) body: AskChatDto,
    @Res() res: Response,
  ): Promise<void> {
    // 검사 실패는 SSE를 열기 전에 문제 응답으로 돌려준다
    const turn = await this.chat.ask(subject, body)
    res.status(200)
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
    res.setHeader('Cache-Control', 'no-cache, no-transform')
    res.setHeader('X-Accel-Buffering', 'no')
    res.flushHeaders()
    let open = true
    const send = (event: ChatEvent | ChatTurnEventDto) => {
      if (!open) return
      res.write(sseFrame(event))
    }
    const ping = setInterval(() => open && res.write(SSE_PING), PING_MS)
    const finish = () => {
      if (!open) return
      open = false
      clearInterval(ping)
      res.end()
    }
    res.on('close', () => {
      open = false
      clearInterval(ping)
    })
    send({
      type: 'turn',
      turnId: turn.id,
      conversationId: turn.conversationId,
      seq: turn.seq,
      context: (turn.context as unknown as Parameters<typeof chipView>[0][]).map(chipView),
      redactions: turn.redactions as Record<string, number>,
    })
    let done!: () => void
    const ended = new Promise<void>((resolve) => {
      done = resolve
    })
    this.background.run(`chat ${turn.id}`, async () => {
      try {
        await this.runner.run(turn.id, (event) => {
          send(event)
          if (event.type === 'answer' || event.type === 'error') finish()
        })
      } finally {
        finish()
        done()
      }
    })
    // 응답 흐름이 끝날 때까지 이 요청을 붙잡는다(같은 실행 안에서 흘린다)
    await ended
  }

  @Get('turns/:id')
  @ApiOkResponse({ type: ChatTurnDto, description: '질문 하나의 지금 상태(폴링·다시 열기). 본인·audit.read' })
  @ApiProblems(401, 404)
  turn(@CurrentSubject() subject: Subject, @Param('id', uuid) id: string): Promise<ChatTurnDto> {
    return this.queries.turn(subject, id)
  }

  @Post('turns/:id/stop')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '진행 중인 답 멈추기(FR-009). 이미 끝났으면 그대로' })
  @ApiProblems(401, 404)
  async stop(@CurrentSubject() subject: Subject, @Param('id', uuid) id: string): Promise<void> {
    await this.chat.stop(subject, id)
  }

  @Put('turns/:id/feedback')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '답 평가(FR-026). null이면 지움' })
  @ApiProblems(400, 401, 404)
  async feedback(
    @CurrentSubject() subject: Subject,
    @Param('id', uuid) id: string,
    @ValidBody(ChatFeedbackDto) body: ChatFeedbackDto,
  ): Promise<void> {
    await this.chat.feedback(subject, id, body.value)
  }

  @Get('conversations')
  @ApiOkResponse({ type: ConversationPageDto, description: '내 대화 목록(보관 제외, 최근순)과 오늘 사용량' })
  @ApiProblems(400, 401)
  conversations(
    @CurrentSubject() subject: Subject,
    @ValidQuery(ListConversationsQueryDto) query: ListConversationsQueryDto,
  ): Promise<ConversationPageDto> {
    return this.queries.conversations(
      subject,
      query.limit ?? 20,
      query.before ? new Date(query.before) : null,
    )
  }

  @Get('conversations/:id')
  @ApiOkResponse({ type: ConversationDto, description: '대화와 모든 질문·답. 본인·audit.read' })
  @ApiProblems(401, 404)
  conversation(@CurrentSubject() subject: Subject, @Param('id', uuid) id: string): Promise<ConversationDto> {
    return this.queries.conversation(subject, id)
  }

  @Post('conversations/:id/archive')
  @HttpCode(204)
  @ApiNoContentResponse({ description: '보관(목록에서 숨김, 삭제 아님, FR-017). 본인만' })
  @ApiProblems(401, 404)
  async archive(@CurrentSubject() subject: Subject, @Param('id', uuid) id: string): Promise<void> {
    await this.chat.archive(subject, id)
  }

  @Get('context')
  @ApiOkResponse({ type: ChatContextChipDto, description: '맥락 칩 풀기(FR-010~FR-013). 볼 수 없으면 404' })
  @ApiProblems(400, 401, 404)
  async context(
    @CurrentSubject() subject: Subject,
    @ValidQuery(ChatContextQueryDto) query: ChatContextQueryDto,
  ): Promise<ChatContextChipDto> {
    return chipView(await this.chat.chip(subject, query))
  }
}
