import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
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
import { DIVISION_CODES } from '../../../../shared/authz/index.js'
import { AdviceSurfaceDto, AiLayoutMetricsDto } from './surface.dto.js'
import { PROJECT_KEY } from '../../../../shared/http/project-key.js'
import { ProjectRefDto } from '../../../taxonomy/index.js'

const STATUSES = [
  'queued',
  'scoping',
  'awaiting_scope',
  'researching',
  'verifying',
  'completed',
  'failed',
  'canceled',
] as const
const AREAS = ['AA', 'TA', 'DA'] as const

const MEDIA = ['pdf', 'docx', 'pptx', 'png', 'jpeg'] as const

export class RedactionsDto {
  @ApiProperty() phone: number
  @ApiProperty() email: number
  @ApiProperty() rrn: number
  @ApiProperty() card: number
  @ApiProperty() account: number
}

export class AttachmentUseDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() id: string
  @ApiProperty({ enum: ['original', 'masked_text'] }) @IsIn(['original', 'masked_text']) sendMode:
    'original' | 'masked_text'
  @ApiProperty({ description: '그림·개인정보 원본 전송 확인(FR-001b)' })
  @IsBoolean()
  confirmedUnmasked: boolean
}

export class IssueAttachmentDto {
  @ApiProperty({ maxLength: 200 }) @IsString() @Length(1, 200) fileName: string
  @ApiProperty({ enum: MEDIA, enumName: 'AttachmentMediaType' })
  @IsIn(MEDIA)
  mediaType: (typeof MEDIA)[number]
  @ApiProperty({ minimum: 1, maximum: 20971520 }) @IsInt() @Min(1) @Max(20971520) sizeBytes: number
}

export class IssuedAttachmentDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ description: '브라우저가 PUT으로 직접 올린다' }) uploadUrl: string
  @ApiProperty({ format: 'date-time' }) expiresAt: string
}

export class AttachmentDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() fileName: string
  @ApiProperty({ enum: MEDIA, enumName: 'AttachmentMediaType' }) mediaType: string
  @ApiProperty() sizeBytes: number
  @ApiProperty({ type: Number, nullable: true }) pageCount: number | null
  @ApiProperty() hasImages: boolean
  @ApiProperty({ type: RedactionsDto }) textRedactions: RedactionsDto
  @ApiProperty({ description: 'PDF 원본 전송 시 가릴 수 없는 개인정보가 있음' })
  pdfTextHasPersonalData: boolean
  @ApiProperty({ enum: ['uploaded', 'ready', 'rejected'] }) status: string
  @ApiProperty({ type: String, nullable: true }) rejectReason: string | null
}

export class CreateAdviceDto {
  @ApiProperty({ enum: ['advice', 'draft_check'] }) @IsIn(['advice', 'draft_check']) kind:
    'advice' | 'draft_check'

  @ApiPropertyOptional({ description: 'draft_check: 리뷰·ADR 초안 인용 CODE@vN' })
  @ValidateIf((o: { kind: string }) => o.kind === 'draft_check')
  @IsString()
  @Matches(/^(ADR|REV)-\d{4,}@v[1-9]\d*$/)
  target?: string

  @ApiPropertyOptional({ type: [AttachmentUseDto], maxItems: 5 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => AttachmentUseDto)
  attachments?: AttachmentUseDto[]

  @ApiPropertyOptional({ maxLength: 30000 })
  @IsOptional()
  @IsString()
  @MaxLength(30000)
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

  @ApiPropertyOptional({ enum: AREAS, isArray: true })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @IsIn(AREAS, { each: true })
  areas?: (typeof AREAS)[number][]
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
  @ApiProperty({ enum: ['helpful', 'not_helpful'] }) @IsIn(['helpful', 'not_helpful']) rating:
    'helpful' | 'not_helpful'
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

export class SupportDto {
  @ApiProperty({ description: '인용 내용이 주장을 뒷받침할 확률(0~1)' }) probability: number
  @ApiProperty({ enum: ['supported', 'check', 'weak'], enumName: 'SupportLevel' }) level:
    'supported' | 'check' | 'weak'
  @ApiProperty({ description: '판정 모델 판' }) model: string
}

export class SupportSummaryDto {
  @ApiProperty({ description: '판정한 주장 수' }) judged: number
  @ApiProperty({ description: '근거 약함' }) weak: number
  @ApiProperty({ description: '확인 필요' }) check: number
}

export class ClaimCitationDto {
  @ApiProperty({ example: 'BSL-TA-0003@v2 #7' }) ref: string
  @ApiProperty({ enum: ['verified', 'superseded'] }) verdict: 'verified' | 'superseded'
  @ApiProperty({ type: Number, nullable: true }) currentVersionNo: number | null
  @ApiProperty({ type: String, nullable: true }) title: string | null
  @ApiProperty({ type: Number, nullable: true, description: '011 뒷받침 확률(판정 없으면 null)' })
  support: number | null
}

export class BaselineVerdictDto {
  @ApiProperty({ enum: ['standard', 'allowed', 'assess', 'sunset', 'sunset_overdue', 'forbidden'] })
  status: string
  @ApiProperty({ type: String, nullable: true }) item: string | null
}

export class SourceRefDto {
  @ApiProperty() attachmentId: string
  @ApiProperty() page: number
}

export class ClaimScopeDto {
  @ApiProperty() divisionCode: string
  @ApiProperty({ type: String, nullable: true }) projectCode: string | null
}

export class ClaimTechnologyDto {
  @ApiProperty({ type: String, nullable: true }) id: string | null
  @ApiProperty() name: string
}

export class ClaimDto {
  @ApiProperty({ example: 'T-1' }) key: string
  @ApiProperty() statement: string
  @ApiProperty() rationale: string
  @ApiProperty({ enum: ['high', 'medium', 'low'] }) confidence: string
  @ApiPropertyOptional({ enum: ['recommend', 'avoid', 'consider'] }) stance?: string
  @ApiPropertyOptional({ type: ClaimTechnologyDto }) technology?: ClaimTechnologyDto
  @ApiPropertyOptional({ enum: ['baseline', 'ai_opinion'] }) basis?: string
  @ApiPropertyOptional({ type: BaselineVerdictDto, nullable: true })
  baselineVerdict?: BaselineVerdictDto | null
  @ApiProperty() conflict: boolean
  @ApiPropertyOptional({ type: ClaimScopeDto, nullable: true }) scope?: ClaimScopeDto | null
  @ApiProperty({ type: [ClaimCitationDto] }) citations: ClaimCitationDto[]
  @ApiProperty() removedCount: number
  @ApiProperty() changedSince: boolean
  @ApiProperty({ type: [SourceRefDto] }) sourceRefs: SourceRefDto[]
  @ApiProperty() grounded: boolean
  @ApiProperty({ type: SupportDto, nullable: true, description: '011 인용 뒷받침(판정 없으면 null)' })
  support: SupportDto | null
}

export class AdviceSectionsDto {
  @ApiProperty({ type: [ClaimDto] }) principles: ClaimDto[]
  @ApiProperty({ type: [ClaimDto] }) technologies: ClaimDto[]
  @ApiProperty({ type: [ClaimDto] }) decisions: ClaimDto[]
  @ApiProperty({ type: [ClaimDto] }) similar: ClaimDto[]
  @ApiProperty({ type: [ClaimDto] }) risks: ClaimDto[]
}

export class AdviceViewDto {
  @ApiProperty() summary: string
  @ApiProperty({ type: String, nullable: true }) scopeNote: string | null
  @ApiProperty() noVerifiedGrounds: boolean
  @ApiProperty() citationTotal: number
  @ApiProperty() citationVerified: number
  @ApiProperty() citationRemoved: number
  @ApiProperty({
    type: SupportSummaryDto,
    nullable: true,
    description: '011 인용 뒷받침 요약(판정 없으면 null)',
  })
  support: SupportSummaryDto | null
  @ApiProperty({ type: AdviceSectionsDto }) sections: AdviceSectionsDto
}

export class AiRequestSummaryDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ example: 'AI-01a2b3c4' }) displayId: string
  @ApiProperty({ enum: ['advice', 'draft_check'] }) kind: string
  @ApiProperty({ enum: STATUSES, enumName: 'AiRequestStatus' }) status: string
  @ApiProperty() excerpt: string
  @ApiProperty({ type: String, nullable: true }) division: string | null
  @ApiProperty({ type: ProjectRefDto, nullable: true }) project: ProjectRefDto | null
  @ApiProperty({ type: Number, nullable: true }) verifiedRate: number | null
  @ApiProperty({ enum: ['helpful', 'not_helpful'], nullable: true, type: String }) feedback: string | null
  @ApiProperty({ format: 'date-time' }) createdAt: string
}

export class AiSystemRefDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
}

export class AiRequestDto extends AiRequestSummaryDto {
  @ApiProperty({ enum: ['timeout', 'provider_error', 'invalid_output'], nullable: true, type: String })
  failure: string | null
  @ApiProperty({ type: AiProgressDto }) progress: AiProgressDto
  @ApiProperty({ type: ProposedScopeDto, nullable: true }) proposedScope: ProposedScopeDto | null
  @ApiProperty({ enum: AREAS, isArray: true, description: '관심 영역(요청자 지정 또는 판정)' })
  areas: string[]
  @ApiProperty({ description: '가린 요구사항(요청자·감사자만)' }) requirement: string
  @ApiProperty({ type: RedactionsDto }) redactions: RedactionsDto
  @ApiProperty({ type: AiSystemRefDto, nullable: true }) system: AiSystemRefDto | null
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
}

export class CreatedAiRequestDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ description: '같은 입력이 10분 안에 끝나 기존 요청을 돌려줌' }) reused: boolean
}

export class ToolCallDto {
  @ApiProperty() seq: number
  @ApiProperty({ enum: ['scoping', 'research'] }) phase: string
  @ApiProperty() tool: string
  @ApiProperty({ type: Object }) args: unknown
  @ApiProperty({ type: [String] }) returnedCitations: string[]
  @ApiProperty() excludedByPolicy: number
  @ApiProperty() truncated: boolean
  @ApiProperty() durationMs: number
  @ApiProperty({ type: String, nullable: true }) error: string | null
}

export class ListAiRequestsQueryDto {
  @ApiPropertyOptional({ enum: ['advice', 'draft_check'] })
  @IsOptional()
  @IsIn(['advice', 'draft_check'])
  kind?: 'advice' | 'draft_check'
  @ApiPropertyOptional({ enum: STATUSES, enumName: 'AiRequestStatus' })
  @IsOptional()
  @IsIn(STATUSES)
  status?: string
  @ApiPropertyOptional({ enum: ['helpful', 'not_helpful', 'none'] })
  @IsOptional()
  @IsIn(['helpful', 'not_helpful', 'none'])
  feedback?: 'helpful' | 'not_helpful' | 'none'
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

export class FindingCitationDto {
  @ApiProperty() ref: string
  @ApiProperty({ enum: ['verified', 'superseded'] }) verdict: string
  @ApiProperty({ type: String, nullable: true }) title: string | null
}

export class DraftFindingDto {
  @ApiProperty() seq: number
  @ApiProperty({
    enum: ['baseline_conflict', 'missing_ground', 'weak_answer', 'design_mismatch', 'weak_alternatives'],
  })
  category: string
  @ApiProperty({ enum: ['system', 'ai'] }) source: string
  @ApiProperty() location: string
  @ApiProperty() message: string
  @ApiProperty({ type: [FindingCitationDto] }) citations: FindingCitationDto[]
  @ApiProperty({ type: String, nullable: true }) suggestedGround: string | null
  @ApiProperty({ enum: ['open', 'applied', 'dismissed'] }) resolution: string
}

export class ResolveFindingDto {
  @ApiProperty({ enum: ['dismissed', 'open'] }) @IsIn(['dismissed', 'open']) resolution: 'dismissed' | 'open'
}

export class LastCheckDto {
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) requestId: string | null
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) checkedAt: string | null
  @ApiProperty() openFindings: number
}

export class AdrPreviewOptionDto {
  @ApiProperty({ maxLength: 120 }) @IsString() @Length(1, 120) name: string
  @ApiProperty({ type: [String] }) @IsArray() @ArrayMaxSize(10) @IsString({ each: true }) pros: string[]
  @ApiProperty({ type: [String] }) @IsArray() @ArrayMaxSize(10) @IsString({ each: true }) cons: string[]
}

export class AdrDraftPreviewDto {
  @ApiProperty({ maxLength: 120 }) @IsString() @Length(1, 120) title: string
  @ApiProperty({ enum: AREAS }) @IsIn(AREAS) area: (typeof AREAS)[number]
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(4)
  @IsIn(['FIN', 'AIR', 'LOG', 'MOB'], { each: true })
  divisionCodes: string[]
  @ApiProperty({ type: String, nullable: true })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Matches(PROJECT_KEY)
  projectCode: string | null
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true })
  systemIds: string[]
  @ApiProperty({ maxLength: 4000 }) @IsString() @MaxLength(4000) context: string
  @ApiProperty({ type: [AdrPreviewOptionDto] })
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => AdrPreviewOptionDto)
  options: AdrPreviewOptionDto[]
  @ApiProperty({ maxLength: 400 }) @IsString() @MaxLength(400) decision: string
  @ApiProperty({ type: [String] }) @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) grounds: string[]
  @ApiProperty({ type: [String] }) @IsArray() @ArrayMaxSize(50) @IsString({ each: true }) claimKeys: string[]
}

export class AdrPreviewQueryDto {
  @ApiProperty({ description: '쉼표로 이은 권고 항목 키(P-1,T-2)' })
  @IsString()
  @Matches(/^[PTDSR]-\d+(,[PTDSR]-\d+)*$/)
  claims: string
}

export class CreatedAdrDraftDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
}

export class RecordApplicationDto {
  @ApiProperty({ enum: ['ground_added'] }) @IsIn(['ground_added']) action: 'ground_added'
  @ApiProperty({ description: '근거를 넣은 초안 CODE@vN' })
  @IsString()
  @Matches(/^(ADR|REV)-\d{4,}@v[1-9]\d*$/)
  target: string
  @ApiProperty({ description: '추가한 근거 인용' }) @IsString() @MaxLength(80) citation: string
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  claimKeys?: string[]
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) findingSeq?: number
}

export class ProvenanceDto {
  @ApiProperty({ format: 'uuid' }) requestId: string
  @ApiProperty() displayId: string
  @ApiProperty({ enum: ['adr_draft_created', 'ground_added'] }) action: string
  @ApiProperty({ type: String, nullable: true }) citation: string | null
  @ApiProperty({ type: [String] }) claimKeys: string[]
  @ApiProperty({ format: 'date-time' }) createdAt: string
}

export class AiStatusDto {
  @ApiProperty({ description: 'AI 기능을 지금 쓸 수 있는지(설정 켜짐 + 제공자 키)' }) enabled: boolean
}

export class AiDivisionPolicyDto {
  @ApiProperty({ enum: DIVISION_CODES, enumName: 'DivisionCode' }) code: string
  @ApiProperty() name: string
  @ApiProperty() externalTransfer: boolean
}

export class AiSettingsDto {
  @ApiProperty() enabled: boolean
  @ApiProperty({ enum: ['anthropic', 'google'] }) primaryProvider: string
  @ApiProperty() primaryModel: string
  @ApiProperty({ enum: ['anthropic', 'google'], nullable: true, type: String }) fallbackProvider:
    string | null
  @ApiProperty({ type: String, nullable: true }) fallbackModel: string | null
  @ApiProperty() dailyLimit: number
  @ApiProperty({ description: '사용자별 하루 채팅 질문 수(008 FR-023)' }) chatDailyLimit: number
  @ApiProperty({ description: 'AI 배치 사용(009 FR-016)' }) layoutEnabled: boolean
  @ApiProperty({ description: '011 인용 뒷받침 판정' }) judgeClaims: boolean
  @ApiProperty({ description: '011 범위 신뢰도 판정' }) judgeScope: boolean
  @ApiProperty({ description: '011 ADR 점검 항목별 점수' }) judgeAdrCheck: boolean
  @ApiProperty({ description: '011 컴플라이언스 사전 판정' }) judgeCompliance: boolean
  @ApiProperty({ description: '판정 키(TYPESAFE_API_KEY)가 있어 판정을 쓸 수 있음' }) judgeAvailable: boolean
  @ApiProperty({ type: [String], description: '키가 있는 제공자' }) configuredProviders: string[]
  @ApiProperty({ type: [AiDivisionPolicyDto] }) divisions: AiDivisionPolicyDto[]
  @ApiProperty() etag: string
}

export class AiDivisionPolicyInputDto {
  @ApiProperty({ enum: DIVISION_CODES, enumName: 'DivisionCode' }) @IsIn(DIVISION_CODES) code: string
  @ApiProperty() @IsBoolean() externalTransfer: boolean
}

export class UpdateAiSettingsDto {
  @ApiPropertyOptional() @IsOptional() @IsBoolean() enabled?: boolean
  @ApiPropertyOptional({ enum: ['anthropic', 'google'] })
  @IsOptional()
  @IsIn(['anthropic', 'google'])
  primaryProvider?: 'anthropic' | 'google'
  @ApiPropertyOptional({ maxLength: 80 }) @IsOptional() @IsString() @Length(1, 80) primaryModel?: string
  @ApiPropertyOptional({ enum: ['anthropic', 'google'], nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsIn(['anthropic', 'google'])
  fallbackProvider?: 'anthropic' | 'google' | null
  @ApiPropertyOptional({ maxLength: 80, nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @Length(1, 80)
  fallbackModel?: string | null
  @ApiPropertyOptional({ minimum: 1, maximum: 200 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  dailyLimit?: number
  @ApiPropertyOptional({ minimum: 1, maximum: 500 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  chatDailyLimit?: number
  @ApiPropertyOptional({ description: 'AI 배치 사용(009)' })
  @IsOptional()
  @IsBoolean()
  layoutEnabled?: boolean
  @ApiPropertyOptional({ description: '011 인용 뒷받침 판정' })
  @IsOptional()
  @IsBoolean()
  judgeClaims?: boolean
  @ApiPropertyOptional({ description: '011 범위 신뢰도 판정' })
  @IsOptional()
  @IsBoolean()
  judgeScope?: boolean
  @ApiPropertyOptional({ description: '011 ADR 점검 항목별 점수' })
  @IsOptional()
  @IsBoolean()
  judgeAdrCheck?: boolean
  @ApiPropertyOptional({ description: '011 컴플라이언스 사전 판정' })
  @IsOptional()
  @IsBoolean()
  judgeCompliance?: boolean
  @ApiPropertyOptional({ type: [AiDivisionPolicyInputDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => AiDivisionPolicyInputDto)
  divisions?: AiDivisionPolicyInputDto[]
}

export class AiMetricsQueryDto {
  @ApiProperty({ format: 'date' }) @Matches(/^\d{4}-\d{2}-\d{2}$/) from: string
  @ApiProperty({ format: 'date' }) @Matches(/^\d{4}-\d{2}-\d{2}$/) to: string
}

export class AiDailyMetricDto {
  @ApiProperty() date: string
  @ApiProperty() requests: number
  @ApiProperty({ type: Number, nullable: true }) verifiedRate: number | null
}

export class AiKindCountDto {
  @ApiProperty() advice: number
  @ApiProperty() draftCheck: number
}

export class AiChatMetricsDto {
  @ApiProperty() turns: number
  @ApiProperty() completed: number
  @ApiProperty() stopped: number
  @ApiProperty() failed: number
  @ApiProperty() failureRate: number
  @ApiProperty({ type: Number, nullable: true }) avgVerifiedRate: number | null
  @ApiProperty({ type: Number, nullable: true }) avgMs: number | null
  @ApiProperty({ type: Number, nullable: true }) helpfulRate: number | null
}

export class AiJudgmentFeatureMetricsDto {
  @ApiProperty({ enum: ['claims', 'scope', 'adrCheck', 'compliance'] }) feature: string
  @ApiProperty() calls: number
  @ApiProperty() failed: number
  @ApiProperty({ type: Number, nullable: true }) avgMs: number | null
  @ApiProperty({ type: Number, nullable: true }) p95Ms: number | null
  @ApiProperty() inputTokens: number
}

export class AiJudgmentMetricsDto {
  @ApiProperty() calls: number
  @ApiProperty() failureRate: number
  @ApiProperty({ type: Number, nullable: true }) p95Ms: number | null
  @ApiProperty() inputTokens: number
  @ApiProperty({ type: [AiJudgmentFeatureMetricsDto] }) byFeature: AiJudgmentFeatureMetricsDto[]
}

export class AiMetricsDto {
  @ApiProperty({ type: AiJudgmentMetricsDto, description: '011 보정 판정 묶음' })
  judgments: AiJudgmentMetricsDto
  @ApiProperty({ type: AiChatMetricsDto, description: '채팅 묶음(008 FR-025)' }) chat: AiChatMetricsDto
  @ApiProperty({ type: () => AiLayoutMetricsDto, description: 'AI 배치 묶음(009 FR-017)' })
  layout: AiLayoutMetricsDto
  @ApiProperty() requests: number
  @ApiProperty({ type: AiKindCountDto }) byKind: AiKindCountDto
  @ApiProperty({ type: 'object', additionalProperties: { type: 'number' } }) failureRateByProvider: Record<
    string,
    number
  >
  @ApiProperty() fallbackRate: number
  @ApiProperty({ type: Number, nullable: true }) verifiedRate: number | null
  @ApiProperty({ type: Number, nullable: true }) helpfulRate: number | null
  @ApiProperty({ type: Number, nullable: true }) conversionRate: number | null
  @ApiProperty({ type: [AiDailyMetricDto] }) daily: AiDailyMetricDto[]
}
