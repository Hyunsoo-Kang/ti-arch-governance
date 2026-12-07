import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator'
import { CHAT_INPUT_LIMITS, CHAT_TURN_STATUSES, type ChatTurnStatus } from '../../domain/chat-turn.js'
import { FEEDBACK_RATINGS, type FeedbackRating, REQUEST_FAILURES } from '../../domain/request.js'
import { SupportDto, SupportSummaryDto } from './advice-view.dto.js'
import { ToolInputDto } from './ai-request.dto.js'

/** 008 contracts/openapi.yaml(채팅) */

const KINDS = ['artifact', 'project', 'system', 'advice'] as const
const VERDICTS = [
  'standard',
  'allowed',
  'assess',
  'sunset',
  'sunset_overdue',
  'forbidden',
  'unknown',
] as const

export class ChatContextInputDto {
  @ApiProperty({ enum: KINDS }) @IsIn(KINDS) kind: (typeof KINDS)[number]
  @ApiProperty({ maxLength: 80 }) @IsString() @Length(1, 80) ref: string
}

export class AskChatDto {
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() conversationId?: string
  @ApiProperty({ minLength: 1, maxLength: CHAT_INPUT_LIMITS.questionChars })
  @IsString()
  @Length(1, CHAT_INPUT_LIMITS.questionChars)
  question: string
  @ApiPropertyOptional({ type: [ChatContextInputDto], maxItems: CHAT_INPUT_LIMITS.contextChips })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(CHAT_INPUT_LIMITS.contextChips)
  @ValidateNested({ each: true })
  @Type(() => ChatContextInputDto)
  context?: ChatContextInputDto[]
}

export class ChatContextQueryDto {
  @ApiProperty({ enum: KINDS }) @IsIn(KINDS) kind: (typeof KINDS)[number]
  @ApiProperty({ maxLength: 80 }) @IsString() @Length(1, 80) ref: string
}

export class ChatFeedbackDto {
  @ApiProperty({ enum: FEEDBACK_RATINGS, nullable: true, type: String })
  @ValidateIf((_, v) => v !== null)
  @IsIn(FEEDBACK_RATINGS)
  value: FeedbackRating | null
}

export class ListConversationsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 50, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number
  @ApiPropertyOptional({ format: 'date-time', description: '이 시각 이전(lastTurnAt) 커서' })
  @IsOptional()
  @IsISO8601()
  before?: string
}

export class ChatContextChipDto {
  @ApiProperty({ enum: KINDS }) kind: string
  @ApiProperty({ description: 'artifact는 CODE@vN, project는 {부문}/{코드}, system은 id' }) ref: string
  @ApiProperty({ type: Number, nullable: true }) versionNo: number | null
  @ApiProperty() title: string
  @ApiProperty({ type: String, nullable: true }) status: string | null
  @ApiProperty({ description: '승인 전 버전(근거 인용 불가, FR-013)' }) draft: boolean
  @ApiProperty({ description: '외부 전송이 꺼진 부문(맥락으로 보내지 않음, FR-012)' })
  transferBlocked: boolean
}

export class ChatStepDto {
  @ApiProperty() seq: number
  @ApiProperty({ description: 'search_artifacts·get_artifact·get_project·get_system·check_technologies' })
  tool: string
  @ApiProperty({ type: Object, description: '모델이 만든 원본 인자(감사 표시용, 모양 보장 없음)' })
  args: unknown
  @ApiProperty({ type: ToolInputDto, description: '화면이 단계 이름을 만드는 도구 입력' }) input: ToolInputDto
  @ApiProperty({ enum: ['running', 'done', 'error'] }) status: 'running' | 'done' | 'error'
  @ApiProperty({ type: Number, nullable: true }) resultCount: number | null
  @ApiProperty({ type: [String], description: '돌려준 CODE@vN' }) citations: string[]
  @ApiProperty({ type: Number, nullable: true }) durationMs: number | null
}

export class ChatCitationDto {
  @ApiPropertyOptional({ description: 'removed면 없음' }) ref?: string
  @ApiProperty({ enum: ['verified', 'superseded', 'removed'] }) verdict: 'verified' | 'superseded' | 'removed'
  @ApiPropertyOptional({
    enum: ['not_found_or_forbidden', 'not_retrieved', 'invalid_item', 'not_approved', 'malformed'],
  })
  removedReason?: string
  @ApiPropertyOptional() currentVersionNo?: number
  @ApiPropertyOptional() title?: string
  @ApiPropertyOptional({ description: '011 뒷받침 확률(0~1)' }) support?: number
}

export class ChatTechnologyVerdictDto {
  @ApiProperty() name: string
  @ApiProperty({ enum: VERDICTS }) verdict: string
  @ApiProperty({ type: String, nullable: true }) item: string | null
}

export class ChatBlockDto {
  @ApiProperty() key: string
  @ApiProperty({ enum: ['heading', 'paragraph', 'list_item', 'quote', 'code'] })
  kind: 'heading' | 'paragraph' | 'list_item' | 'quote' | 'code'
  @ApiProperty() depth: number
  @ApiProperty() ordered: boolean
  @ApiProperty() text: string
  @ApiProperty({ type: [ChatCitationDto] }) citations: ChatCitationDto[]
  @ApiProperty() opinion: boolean
  @ApiProperty() grounded: boolean
  @ApiProperty({ type: [ChatTechnologyVerdictDto] }) technologyVerdicts: ChatTechnologyVerdictDto[]
  @ApiPropertyOptional({ type: () => SupportDto, description: '011 인용 뒷받침(판정 있을 때만)' })
  support?: SupportDto
}

export class ChatAnswerStatsDto {
  @ApiProperty() total: number
  @ApiProperty() verified: number
  @ApiProperty() removed: number
}

export class ChatAnswerDto {
  @ApiProperty({ enum: ['chat@1'] }) schema: string
  @ApiProperty({ type: [ChatBlockDto] }) blocks: ChatBlockDto[]
  @ApiProperty({ type: ChatAnswerStatsDto }) stats: ChatAnswerStatsDto
  @ApiPropertyOptional({ type: () => SupportSummaryDto, description: '011 인용 뒷받침 요약(판정 있을 때만)' })
  support?: SupportSummaryDto
}

export class ChatTechnologyFactDto {
  @ApiProperty() name: string
  @ApiProperty({ enum: VERDICTS }) verdict: string
  @ApiProperty({ type: String, nullable: true }) item: string | null
  @ApiPropertyOptional({ type: [String] }) successors?: string[]
}

export class ChatTurnDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ format: 'uuid' }) conversationId: string
  @ApiProperty() seq: number
  @ApiProperty({ enum: CHAT_TURN_STATUSES })
  status: ChatTurnStatus
  @ApiProperty({ enum: REQUEST_FAILURES, nullable: true, type: String })
  failure: string | null
  @ApiProperty({ description: '본인에게는 원문, 감사자에게는 가린 글' }) question: string
  @ApiProperty({ type: 'object', additionalProperties: { type: 'integer' } }) redactions: Record<
    string,
    number
  >
  @ApiProperty({ type: [ChatContextChipDto] }) context: ChatContextChipDto[]
  @ApiProperty({ type: [ChatStepDto] }) steps: ChatStepDto[]
  @ApiProperty({ type: String, nullable: true, description: '진행 중일 때 지금까지의 글(인용 토큰 포함)' })
  draftText: string | null
  @ApiProperty({ type: ChatAnswerDto, nullable: true }) answer: ChatAnswerDto | null
  @ApiProperty({ type: [ChatTechnologyFactDto] }) technologyFacts: ChatTechnologyFactDto[]
  @ApiProperty({ type: Number, nullable: true }) verifiedRate: number | null
  @ApiProperty() limitReached: boolean
  @ApiProperty({ enum: FEEDBACK_RATINGS, nullable: true, type: String }) feedback: string | null
  @ApiProperty({ format: 'date-time' }) createdAt: string
  @ApiProperty({ format: 'date-time', nullable: true, type: String }) finishedAt: string | null
}

export class ChatUsageDto {
  @ApiProperty() todayUsed: number
  @ApiProperty() dailyLimit: number
  @ApiProperty({ format: 'date-time', description: '다음 KST 자정' }) resetsAt: string
}

export class ConversationSummaryDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() title: string
  @ApiProperty() turnCount: number
  @ApiProperty({ format: 'date-time' }) lastTurnAt: string
  @ApiProperty({ description: '진행 중 질문이 있는지' }) streaming: boolean
  @ApiProperty({ description: '질문이 30개를 넘어 새 대화를 권함(FR-018)' }) long: boolean
}

export class ConversationPageDto {
  @ApiProperty({ type: [ConversationSummaryDto] }) items: ConversationSummaryDto[]
  @ApiProperty({ type: ChatUsageDto }) usage: ChatUsageDto
}

export class ConversationDto extends ConversationSummaryDto {
  @ApiProperty() archived: boolean
  @ApiProperty({ type: [ChatTurnDto] }) turns: ChatTurnDto[]
}

/** SSE 이벤트(data JSON). event 이름 = type */
export class ChatTurnEventDto {
  @ApiProperty({ enum: ['turn'] }) type: 'turn'
  @ApiProperty({ format: 'uuid' }) turnId: string
  @ApiProperty({ format: 'uuid' }) conversationId: string
  @ApiProperty() seq: number
  @ApiProperty({ type: [ChatContextChipDto] }) context: ChatContextChipDto[]
  @ApiProperty({ type: 'object', additionalProperties: { type: 'integer' } }) redactions: Record<
    string,
    number
  >
}

export class ChatStepEventDto {
  @ApiProperty({ enum: ['step'] }) type: 'step'
  @ApiProperty({ type: ChatStepDto }) step: ChatStepDto
}

export class ChatDeltaEventDto {
  @ApiProperty({ enum: ['delta'] }) type: 'delta'
  @ApiProperty({ description: '이어 붙일 글 조각(인용 토큰 포함 가능)' }) text: string
}

export class ChatAnswerEventDto {
  @ApiProperty({ enum: ['answer'] }) type: 'answer'
  @ApiProperty({ type: ChatTurnDto }) turn: ChatTurnDto
}

export class ChatErrorEventDto {
  @ApiProperty({ enum: ['error'] }) type: 'error'
  @ApiProperty({ enum: REQUEST_FAILURES }) failure: string
  @ApiProperty() message: string
}
