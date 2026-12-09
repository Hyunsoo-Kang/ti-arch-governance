import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator'
import { ARCHITECT_AREAS, type ArchitectArea, DIVISION_CODES } from '../../../../shared/authz/index.js'
import { PROJECT_KEY } from '../../../../shared/http/project-key.js'
import { ProjectRefDto } from '../../../taxonomy/index.js'
import { ATTACHMENT_LIMITS } from '../../domain/attachment.js'
import {
  FEEDBACK_RATINGS,
  type FeedbackRating,
  MAX_CURRENT_SYSTEMS,
  REQUEST_FAILURES,
  REQUEST_KINDS,
  REQUEST_STATUSES,
  REQUIREMENT_MAX,
  type RequestKind,
  type RequestStatus,
} from '../../domain/request.js'
import { REQUEST_STAGES, type RequestStage } from '../../domain/advice.js'
import { PROPOSAL_LIMITS } from '../../domain/proposal.js'
import { AdviceViewDto } from './advice-view.dto.js'
import { AttachmentDto, AttachmentUseDto, RedactionsDto } from './attachment.dto.js'
import { DraftFindingDto } from './draft-check.dto.js'
import { ACTIONS } from '../../domain/surface/catalog.js'
import { AdviceSurfaceDto } from './surface.dto.js'

const FEEDBACK_FILTERS = [...FEEDBACK_RATINGS, 'none'] as const

export class CreateAdviceDto {
  @ApiProperty({ enum: REQUEST_KINDS }) @IsIn(REQUEST_KINDS) kind: RequestKind

  @ApiPropertyOptional({ description: 'draft_check: 리뷰·ADR 초안 인용 CODE@vN' })
  @ValidateIf((o: { kind: string }) => o.kind === 'draft_check')
  @IsString()
  @Matches(/^(ADR|REV)-\d{4,}@v[1-9]\d*$/)
  target?: string

  @ApiPropertyOptional({ type: [AttachmentUseDto], maxItems: ATTACHMENT_LIMITS.perRequest })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(ATTACHMENT_LIMITS.perRequest)
  @ValidateNested({ each: true })
  @Type(() => AttachmentUseDto)
  attachments?: AttachmentUseDto[]

  @ApiPropertyOptional({ maxLength: REQUIREMENT_MAX })
  @IsOptional()
  @IsString()
  @MaxLength(REQUIREMENT_MAX)
  requirement?: string

  @ApiPropertyOptional({ enum: DIVISION_CODES, enumName: 'DivisionCode', nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsIn(DIVISION_CODES)
  divisionCode?: string | null

  @ApiPropertyOptional({ nullable: true, type: String, description: '`{부문}/{코드}`' })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Matches(PROJECT_KEY)
  projectCode?: string | null

  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  systemId?: string | null

  @ApiPropertyOptional({ enum: ARCHITECT_AREAS, isArray: true })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(ARCHITECT_AREAS.length)
  @IsIn(ARCHITECT_AREAS, { each: true })
  areas?: ArchitectArea[]

  @ApiPropertyOptional({
    enum: REQUEST_STAGES,
    enumName: 'AdviceStage',
    description: '047 사전영업/RFP(기본 rfp), 054 제안 초안(proposal: projectCode·projectDocuments 필수)',
  })
  @IsOptional()
  @IsIn(REQUEST_STAGES)
  stage?: RequestStage

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    maxItems: MAX_CURRENT_SYSTEMS,
    description: '047 현행 시스템. 서버 구성으로 현행 위험을 만든다',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_CURRENT_SYSTEMS)
  @IsUUID('all', { each: true })
  systemIds?: string[]

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    type: String,
    description: '047 이어갈 사전영업 권고(내 것, 완료). stage=rfp일 때만',
  })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  basedOnId?: string | null

  @ApiPropertyOptional({
    type: [AttachmentUseDto],
    maxItems: PROPOSAL_LIMITS.documents,
    description: '054 제안 초안 입력 프로젝트 문서(id는 문서 판 id). stage=proposal일 때 1개 이상',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(PROPOSAL_LIMITS.documents)
  @ValidateNested({ each: true })
  @Type(() => AttachmentUseDto)
  projectDocuments?: AttachmentUseDto[]

  @ApiPropertyOptional({
    maxLength: PROPOSAL_LIMITS.strategyNote,
    description: '054 전략 메모(차별점·고객 관심사·수주 전략)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(PROPOSAL_LIMITS.strategyNote)
  strategyNote?: string
}

export class ConfirmScopeDto {
  @ApiProperty({ enum: DIVISION_CODES, enumName: 'DivisionCode' }) @IsIn(DIVISION_CODES) divisionCode: string

  @ApiPropertyOptional({ nullable: true, type: String, description: '`{부문}/{코드}`' })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Matches(PROJECT_KEY)
  projectCode?: string | null

  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  systemId?: string | null
}

export class FeedbackDto {
  @ApiProperty({ enum: FEEDBACK_RATINGS }) @IsIn(FEEDBACK_RATINGS) rating: FeedbackRating
  @ApiPropertyOptional({ maxLength: 500 }) @IsOptional() @IsString() @Length(0, 500) comment?: string
}

export class AiProgressDto {
  @ApiProperty() toolCalls: number
  @ApiProperty({ description: '지금까지 살펴본 산출물 수' }) examined: number
  @ApiProperty({ type: String, nullable: true }) lastTool: string | null
}

export class ScopeChoiceDto {
  @ApiProperty() code: string
  @ApiProperty({ description: '0~1' }) confidence: number
}

export class ScopeProjectChoiceDto {
  @ApiProperty({ description: '프로젝트 코드, new(새 프로젝트), none(특정 프로젝트 없음)' }) choice: string
  @ApiProperty({ description: '0~1' }) confidence: number
}

export class ScopeAreasDto {
  @ApiProperty() AA: number
  @ApiProperty() TA: number
  @ApiProperty() DA: number
}

export class ScopeJudgmentDto {
  @ApiProperty({ description: '판정 모델 판' }) model: string
  @ApiProperty({ type: ScopeChoiceDto }) division: ScopeChoiceDto
  @ApiProperty({ type: ScopeProjectChoiceDto }) project: ScopeProjectChoiceDto
  @ApiProperty({ type: ScopeAreasDto, description: '영역별 필요 확률' }) areas: ScopeAreasDto
  @ApiProperty({ description: '부문·프로젝트 신뢰도 중 낮은 쪽' }) confidence: number
  @ApiProperty({ description: '판정이 AI 제안과 같음' }) agrees: boolean
  @ApiProperty({ description: '신뢰도가 높아 범위 확인을 건너뜀' }) autoConfirmed: boolean
}

export class ProposedScopeDto {
  @ApiProperty() divisionCode: string
  @ApiProperty({ type: String, nullable: true }) projectCode: string | null
  @ApiProperty({ type: String, nullable: true }) newProjectName: string | null
  @ApiProperty() reason: string
  @ApiPropertyOptional({ type: ScopeJudgmentDto, description: '011 범위 신뢰도(판정이 있을 때만)' })
  judgment?: ScopeJudgmentDto
}

export class AiRequestSummaryDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ example: 'AI-01a2b3c4' }) displayId: string
  @ApiProperty({ enum: REQUEST_KINDS }) kind: string
  @ApiProperty({ enum: REQUEST_STATUSES, enumName: 'AiRequestStatus' }) status: string
  @ApiProperty({ enum: REQUEST_STAGES, enumName: 'AdviceStage' }) stage: RequestStage
  @ApiProperty() excerpt: string
  @ApiProperty({ type: String, nullable: true }) division: string | null
  @ApiProperty({ type: ProjectRefDto, nullable: true }) project: ProjectRefDto | null
  @ApiProperty({ type: Number, nullable: true }) verifiedRate: number | null
  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'AI가 낸 인용 수. null=결과 없음, 0=인용 없이 답함(확인률 없음)',
  })
  citationTotal: number | null
  @ApiProperty({ enum: FEEDBACK_RATINGS, nullable: true, type: String }) feedback: string | null
  @ApiProperty({ format: 'date-time' }) createdAt: string
}

export class AiSystemRefDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
}

export class AiRequestLinkDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ example: 'AI-01a2b3c4' }) displayId: string
}

export class AiContinuationDto extends AiRequestLinkDto {
  @ApiProperty({ enum: REQUEST_STATUSES, enumName: 'AiRequestStatus' }) status: string
  @ApiProperty({ format: 'date-time' }) createdAt: string
}

export class AiRequestDto extends AiRequestSummaryDto {
  @ApiProperty({ enum: REQUEST_FAILURES, nullable: true, type: String })
  failure: string | null
  @ApiProperty({ type: AiProgressDto }) progress: AiProgressDto
  @ApiProperty({ type: ProposedScopeDto, nullable: true }) proposedScope: ProposedScopeDto | null
  @ApiProperty({ enum: ARCHITECT_AREAS, isArray: true, description: '관심 영역(요청자 지정 또는 판정)' })
  areas: string[]
  @ApiProperty({ description: '가린 요구사항(요청자·감사자만)' }) requirement: string
  @ApiProperty({ type: RedactionsDto }) redactions: RedactionsDto
  @ApiProperty({ type: AiSystemRefDto, nullable: true }) system: AiSystemRefDto | null
  @ApiProperty({ type: [AiSystemRefDto], description: '047 현행 시스템' }) systems: AiSystemRefDto[]
  @ApiProperty({ type: AiRequestLinkDto, nullable: true, description: '047 이어간 사전영업 권고' })
  basedOn: AiRequestLinkDto | null
  @ApiProperty({ type: [AiContinuationDto], description: '047 이 사전영업에서 이어간 요청(최근 5개)' })
  continuations: AiContinuationDto[]
  @ApiProperty({ type: [AttachmentDto] }) attachments: AttachmentDto[]
  @ApiProperty({ type: String, nullable: true, description: 'draft_check 대상 초안' }) target: string | null
  @ApiProperty({ type: () => [DraftFindingDto] }) findings: DraftFindingDto[]
  @ApiProperty({ type: String, nullable: true, enum: ['fallback'] }) providerNote: string | null
  @ApiProperty() limitReached: boolean
  @ApiProperty() excludedByPolicy: number
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) groundsAsOf: string | null
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) regenerateOf: string | null
  @ApiProperty({ type: String, nullable: true }) feedbackComment: string | null
  @ApiProperty({ type: AdviceViewDto, nullable: true }) advice: AdviceViewDto | null
  @ApiProperty({
    type: () => AdviceSurfaceDto,
    nullable: true,
    description: '009 A2UI 결과 화면(완료된 권고만)',
  })
  surface: AdviceSurfaceDto | null
  @ApiProperty({
    enum: ACTIONS,
    isArray: true,
    description: '보는 사람이 할 수 있는 결과 화면 동작(009 FR-014)',
  })
  actions: (typeof ACTIONS)[number][]
}

export class CreatedAiRequestDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ description: '같은 입력이 10분 안에 끝나 기존 요청을 돌려줌' }) reused: boolean
}

export class ToolInputDto {
  @ApiProperty({ type: String, nullable: true }) query: string | null
  @ApiProperty({ type: String, nullable: true }) citation: string | null
  @ApiProperty({ type: String, nullable: true }) divisionCode: string | null
  @ApiProperty({ type: String, nullable: true }) projectCode: string | null
  @ApiProperty({ type: String, nullable: true, description: '시스템 이름, 없으면 id' }) system: string | null
  @ApiProperty({ type: [String] }) names: string[]
}

export class ToolCallDto {
  @ApiProperty() seq: number
  @ApiProperty({ enum: ['scoping', 'research'] }) phase: string
  @ApiProperty() tool: string
  @ApiProperty({ type: Object, description: '모델이 만든 원본 인자(감사 표시용, 모양 보장 없음)' })
  args: unknown
  @ApiProperty({ type: ToolInputDto, description: '화면이 쓰는 도구 입력(서버가 읽어 정리)' })
  input: ToolInputDto
  @ApiProperty({ type: [String] }) returnedCitations: string[]
  @ApiProperty() excludedByPolicy: number
  @ApiProperty() truncated: boolean
  @ApiProperty() durationMs: number
  @ApiProperty({ type: String, nullable: true }) error: string | null
}

export class ListAiRequestsQueryDto {
  @ApiPropertyOptional({ enum: REQUEST_KINDS })
  @IsOptional()
  @IsIn(REQUEST_KINDS)
  kind?: RequestKind
  @ApiPropertyOptional({ enum: REQUEST_STATUSES, enumName: 'AiRequestStatus' })
  @IsOptional()
  @IsIn(REQUEST_STATUSES)
  status?: RequestStatus
  @ApiPropertyOptional({ enum: FEEDBACK_FILTERS })
  @IsOptional()
  @IsIn(FEEDBACK_FILTERS)
  feedback?: (typeof FEEDBACK_FILTERS)[number]
  @ApiPropertyOptional({ maxLength: 100 }) @IsOptional() @IsString() @MaxLength(100) q?: string
  @ApiPropertyOptional({ format: 'uuid', description: 'audit.read만' })
  @IsOptional()
  @IsUUID()
  requesterId?: string
  @ApiPropertyOptional({ default: 1 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number
  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number
}

export class AiRequestPageDto {
  @ApiProperty({ type: [AiRequestSummaryDto] }) items: AiRequestSummaryDto[]
  @ApiProperty() total: number
  @ApiProperty() page: number
  @ApiProperty() limit: number
  @ApiProperty({ description: '오늘(KST) 쓴 요청 수' }) todayUsed: number
  @ApiProperty() dailyLimit: number
}
