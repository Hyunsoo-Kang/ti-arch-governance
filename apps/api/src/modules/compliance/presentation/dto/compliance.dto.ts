import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator'
import { ARCHITECT_AREAS } from '../../../../shared/authz/index.js'
import { UserRefDto } from '../../../artifacts/index.js'
import { DecideDto } from '../../../reviews/index.js'

const toBool = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value
const DAY = /^\d{4}-\d{2}-\d{2}$/
const ITEM_KEY = /^[KB]-[1-9]\d*$/
const STAGES = [
  'draft',
  'self_submitted',
  'in_review',
  'approved',
  'waived',
  'rejected',
  'superseded',
  'discarded',
] as const
const GRADES = ['compliant', 'partial', 'noncompliant'] as const
const ANSWERS = ['met', 'unmet', 'na'] as const
const JUDGMENTS = ['compliant', 'noncompliant', 'exception', 'na'] as const
const ACTION_STATUSES = ['open', 'resolved', 'closed'] as const
const CAMPAIGN_STATUSES = ['draft', 'open', 'closed'] as const

/* ---------- 공통 ---------- */

export class CmpLinkDto {
  @ApiProperty({ maxLength: 80 }) @IsString() @MaxLength(80) name: string
  @ApiProperty({ maxLength: 500, pattern: '^https?://' })
  @IsString()
  @MaxLength(500)
  @Matches(/^https?:\/\//)
  url: string
}

export class CmpGroundRefDto {
  @ApiProperty({ description: 'PRN-·BSL- 코드' })
  @IsString()
  @Matches(/^(PRN|BSL)(-(AA|TA|DA))?-\d{4,}$/)
  code: string

  @ApiProperty() @IsInt() @Min(1) versionNo: number

  @ApiPropertyOptional({ description: '기준선 항목 번호' })
  @IsOptional()
  @IsInt()
  @Min(1)
  itemNo?: number
}

export class CmpGroundDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiPropertyOptional() itemNo?: number
  @ApiProperty({ description: '예: BSL-TA-0003@v2 #7' }) label: string
  @ApiProperty({ type: String, nullable: true }) title: string | null
  @ApiProperty({ type: Number, nullable: true }) latestVersionNo: number | null
  @ApiProperty() retired: boolean
}

export class CitationRefDto {
  @ApiProperty({ pattern: '^(REV|ADR)-\\d{4,}$' })
  @IsString()
  @Matches(/^(REV|ADR)(-(AA|TA|DA))?-\d{4,}$/)
  code: string

  @ApiProperty() @IsInt() @Min(1) versionNo: number

  @ApiProperty({ enum: ['version', 'checklist', 'finding'] })
  @IsIn(['version', 'checklist', 'finding'])
  target: 'version' | 'checklist' | 'finding'

  @ApiPropertyOptional({ description: 'checklist C-n · finding F-n' })
  @IsOptional()
  @IsInt()
  @Min(1)
  no?: number
}

export class CitationViewDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty({ enum: ['version', 'checklist', 'finding'] }) target: string
  @ApiPropertyOptional() no?: number
  @ApiProperty({ description: 'REV-0012@v1 F-2' }) label: string
  @ApiProperty({ type: String, nullable: true }) title: string | null
  @ApiProperty() retired: boolean
  @ApiProperty({ type: String, nullable: true, description: '지적사항 현재 상태' }) currentStatus:
    string | null
  @ApiProperty({ type: String, nullable: true, description: '체크리스트 응답' }) answer: string | null
  @ApiProperty({ type: String, nullable: true }) severity: string | null
}

export class ReasonInputDto {
  @ApiProperty({ minLength: 10, maxLength: 2000 })
  @IsString()
  @MinLength(10)
  @MaxLength(2000)
  reason: string
}

export class CmpReadinessItemDto {
  @ApiProperty() code: string
  @ApiProperty() message: string
  @ApiPropertyOptional({ type: [String] }) itemKeys?: string[]
}

export class CountsDto {
  @ApiProperty() compliant: number
  @ApiProperty() noncompliant: number
  @ApiProperty() exception: number
  @ApiProperty() na: number
  @ApiProperty() total: number
}

export class ScoreDto {
  @ApiProperty({ type: Number, nullable: true, description: '천분율(875 = 87.5%)' }) rate: number | null
  @ApiProperty({ type: String, enum: GRADES, nullable: true }) grade: string | null
  @ApiProperty({ type: CountsDto }) counts: CountsDto
  @ApiProperty() passThreshold: number
}

/* ---------- 평가표 ---------- */

export class TemplateItemInputDto {
  @ApiPropertyOptional({ description: '기존 항목이면 번호 유지, 새 항목은 생략' })
  @IsOptional()
  @IsInt()
  @Min(1)
  no?: number

  @ApiProperty({ maxLength: 500 }) @IsString() @MaxLength(500) question: string

  @ApiPropertyOptional({ type: String, maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  guide?: string | null

  @ApiProperty() @IsBoolean() required: boolean
  @ApiProperty() @IsBoolean() evidenceRequired: boolean

  @ApiPropertyOptional({ type: String, enum: ARCHITECT_AREAS, nullable: true })
  @IsOptional()
  @IsIn([...ARCHITECT_AREAS, null])
  area?: 'AA' | 'TA' | 'DA' | null

  @ApiPropertyOptional({ type: [CmpGroundRefDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => CmpGroundRefDto)
  grounds?: CmpGroundRefDto[]
}

export class CmpStageInputDto {
  @ApiProperty({ maxLength: 40 }) @IsString() @MaxLength(40) name: string

  @ApiProperty({ type: String, enum: ARCHITECT_AREAS, nullable: true })
  @IsIn([...ARCHITECT_AREAS, null])
  area: 'AA' | 'TA' | 'DA' | null
}

export class CreateTemplateDto {
  @ApiProperty({ maxLength: 60 }) @IsString() @MaxLength(60) name: string

  @ApiPropertyOptional({ type: String, maxLength: 500, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null

  @ApiProperty({ type: [TemplateItemInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => TemplateItemInputDto)
  items: TemplateItemInputDto[]

  @ApiPropertyOptional({ minimum: 500, maximum: 1000, default: 900 })
  @IsOptional()
  @IsInt()
  @Min(500)
  @Max(1000)
  passThreshold?: number

  @ApiProperty({ type: [CmpStageInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => CmpStageInputDto)
  stages: CmpStageInputDto[]
}

export class UpdateTemplateDto {
  @ApiPropertyOptional({ maxLength: 60 }) @IsOptional() @IsString() @MaxLength(60) name?: string

  @ApiPropertyOptional({ type: String, maxLength: 500, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null

  @ApiPropertyOptional({ description: 'false면 사용 중지(삭제는 없음)' })
  @IsOptional()
  @IsBoolean()
  active?: boolean
}

export class PublishTemplateDto {
  @ApiProperty({ type: [TemplateItemInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => TemplateItemInputDto)
  items: TemplateItemInputDto[]

  @ApiPropertyOptional({ minimum: 500, maximum: 1000 })
  @IsOptional()
  @IsInt()
  @Min(500)
  @Max(1000)
  passThreshold?: number
}

export class PublishLineDto {
  @ApiProperty({ type: [CmpStageInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => CmpStageInputDto)
  stages: CmpStageInputDto[]
}

export class TemplateItemDto {
  @ApiProperty() no: number
  @ApiProperty() question: string
  @ApiProperty({ type: String, nullable: true }) guide: string | null
  @ApiProperty() required: boolean
  @ApiProperty() evidenceRequired: boolean
  @ApiProperty({ type: String, enum: ARCHITECT_AREAS, nullable: true }) area: string | null
  @ApiProperty({ type: [CmpGroundDto] }) grounds: CmpGroundDto[]
  @ApiProperty() groundChanged: boolean
}

export class TemplateVersionDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ format: 'uuid' }) templateId: string
  @ApiProperty() versionNo: number
  @ApiProperty() passThreshold: number
  @ApiProperty({ format: 'date-time' }) createdAt: string
  @ApiProperty({ type: [TemplateItemDto] }) items: TemplateItemDto[]
}

export class CmpStageDto {
  @ApiProperty() order: number
  @ApiProperty() name: string
  @ApiProperty({ type: String, enum: ARCHITECT_AREAS, nullable: true }) area: string | null
}

export class ApprovalLineDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ format: 'uuid' }) templateId: string
  @ApiProperty() versionNo: number
  @ApiProperty({ type: [CmpStageDto] }) stages: CmpStageDto[]
}

export class TemplateVersionNoDto {
  @ApiProperty() versionNo: number
  @ApiProperty({ format: 'date-time' }) createdAt: string
}

export class TemplateDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty({ type: String, nullable: true }) description: string | null
  @ApiProperty() active: boolean
  @ApiProperty({ type: TemplateVersionDto }) version: TemplateVersionDto
  @ApiProperty({ type: ApprovalLineDto }) approvalLine: ApprovalLineDto
  @ApiProperty() groundChanged: boolean
  @ApiProperty({ type: [TemplateVersionNoDto] }) versions: TemplateVersionNoDto[]
}

export class TemplateQueryDto {
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) versionNo?: number
}

/* ---------- 회차 ---------- */

export class TargetInputDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() systemId: string
  @ApiProperty({ format: 'uuid' }) @IsUUID() assessorId: string

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  selfCheckerId?: string | null
}

export class CampaignInputDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: 60 })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  name?: string

  @ApiPropertyOptional({ format: 'date' }) @IsOptional() @IsString() @Matches(DAY) dueOn?: string
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() templateId?: string

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  divisionCodes?: string[]

  @ApiPropertyOptional({ type: [TargetInputDto], description: '준비 중에만 전체 교체' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => TargetInputDto)
  targets?: TargetInputDto[]
}

export class AddTargetsDto {
  @ApiProperty({ type: [TargetInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => TargetInputDto)
  targets: TargetInputDto[]
}

export class CampaignQueryDto {
  @ApiPropertyOptional({ enum: CAMPAIGN_STATUSES }) @IsOptional() @IsIn(CAMPAIGN_STATUSES) status?:
    'draft' | 'open' | 'closed'
  @ApiPropertyOptional() @IsOptional() @IsString() division?: string
}

export class CampaignTemplateRefDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty({ type: Number, nullable: true, description: '시작 시 고정' }) versionNo: number | null
}

export class CampaignTargetDto {
  @ApiProperty({ format: 'uuid' }) systemId: string
  @ApiProperty() systemName: string
  @ApiProperty({ format: 'uuid' }) assessorId: string
  @ApiProperty() assessorName: string
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) selfCheckerId: string | null
  @ApiProperty({ type: String, nullable: true }) selfCheckerName: string | null
  @ApiProperty({ type: String, nullable: true }) assessmentCode: string | null
}

export class CampaignDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty({ format: 'date' }) dueOn: string
  @ApiProperty({ enum: CAMPAIGN_STATUSES }) status: string
  @ApiProperty({ type: CampaignTemplateRefDto }) template: CampaignTemplateRefDto
  @ApiProperty({ type: [String] }) divisionCodes: string[]
  @ApiProperty({
    type: [CampaignTargetDto],
    description: '목록 응답에서는 비어 있다(targetCount로 수를 본다)',
  })
  targets: CampaignTargetDto[]
  @ApiProperty({ description: '대상 시스템 수' }) targetCount: number
  @ApiProperty({ type: 'object', additionalProperties: { type: 'integer' }, description: '단계별 건수' })
  progress: Record<string, number>
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) startedAt: string | null
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) closedAt: string | null
  @ApiProperty() canManage: boolean
}

export class StartCreatedDto {
  @ApiProperty() systemId: string
  @ApiProperty() code: string
}

export class StartSkippedDto {
  @ApiProperty() systemId: string
  @ApiProperty() code: string
  @ApiProperty({ enum: ['exists', 'inactive'] }) reason: string
}

export class StartResultDto {
  @ApiProperty({ type: [StartCreatedDto] }) created: StartCreatedDto[]
  @ApiProperty({ type: [StartSkippedDto] }) skipped: StartSkippedDto[]
}

export class AssigneeOptionsQueryDto {
  @ApiProperty({ type: [String], description: '시스템 ID 목록' })
  @Transform(({ value }: { value: unknown }) =>
    Array.isArray(value) ? (value as unknown[]) : value ? [value] : [],
  )
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID('all', { each: true })
  systemId: string[]
}

export class AssigneeOptionDto {
  @ApiProperty({ format: 'uuid' }) systemId: string
  @ApiProperty() systemName: string
  @ApiProperty() division: string
  @ApiProperty() active: boolean
  @ApiProperty({ type: [UserRefDto] }) architects: UserRefDto[]
  @ApiProperty({ type: [UserRefDto] }) delivery: UserRefDto[]
  @ApiProperty({ type: String, nullable: true }) defaultAssessorId: string | null
  @ApiProperty({ type: String, nullable: true }) defaultSelfCheckerId: string | null
}

export class DivisionPeopleDto {
  @ApiProperty() division: string
  @ApiProperty({ type: [UserRefDto] }) architects: UserRefDto[]
  @ApiProperty({ type: [UserRefDto] }) delivery: UserRefDto[]
}

export class TargetSystemOptionDto {
  @ApiProperty({ format: 'uuid' }) systemId: string
  @ApiProperty() systemName: string
  @ApiProperty() division: string
  @ApiProperty() active: boolean
  @ApiProperty({ type: String, nullable: true }) defaultAssessorId: string | null
  @ApiProperty({ type: String, nullable: true }) defaultSelfCheckerId: string | null
}

export class TargetOptionsDto {
  @ApiProperty({
    type: [DivisionPeopleDto],
    description: '부문별 아키텍트(평가 담당)·수행팀(자가 점검 담당)',
  })
  people: DivisionPeopleDto[]
  @ApiProperty({
    type: [TargetSystemOptionDto],
    description: '대상 부문의 사용 중 시스템 + 이미 대상인 시스템',
  })
  systems: TargetSystemOptionDto[]
}

/* ---------- 평가 ---------- */

export class CreateAdhocDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() systemId: string
  @ApiProperty({ format: 'uuid' }) @IsUUID() templateId: string

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  selfCheckerId?: string | null

  @ApiPropertyOptional({ maxLength: 120 }) @IsOptional() @IsString() @MaxLength(120) title?: string
}

export class CreatedAssessmentDto {
  @ApiProperty() code: string
}

export class AssigneesDto {
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() assessorId?: string

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  selfCheckerId?: string | null
}

export class SelfCheckInputDto {
  @ApiProperty({ type: String, enum: ANSWERS, nullable: true })
  @IsIn([...ANSWERS, null])
  answer: 'met' | 'unmet' | 'na' | null

  @ApiPropertyOptional({ maxLength: 2000 }) @IsOptional() @IsString() @MaxLength(2000) note?: string

  @ApiPropertyOptional({ type: [CmpLinkDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => CmpLinkDto)
  links?: CmpLinkDto[]

  @ApiPropertyOptional({ type: [CitationRefDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => CitationRefDto)
  citations?: CitationRefDto[]
}

export class SelfItemInputDto {
  @ApiProperty({ pattern: '^[KB]-\\d+$' }) @IsString() @Matches(ITEM_KEY) key: string
  @ApiProperty({ type: SelfCheckInputDto })
  @ValidateNested()
  @Type(() => SelfCheckInputDto)
  self: SelfCheckInputDto
}

export class TechnologyRemoveDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() technologyId: string
  @ApiProperty({ minLength: 5, maxLength: 500 }) @IsString() @MinLength(5) @MaxLength(500) reason: string
}

export class TechnologyChangeDto {
  @ApiPropertyOptional({ type: [String], format: 'uuid' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(60)
  @IsUUID('all', { each: true })
  add?: string[]

  @ApiPropertyOptional({ type: [TechnologyRemoveDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TechnologyRemoveDto)
  remove?: TechnologyRemoveDto[]
}

export class SaveSelfCheckDto {
  @ApiPropertyOptional({ type: [SelfItemInputDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => SelfItemInputDto)
  items?: SelfItemInputDto[]

  @ApiPropertyOptional({ type: TechnologyChangeDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => TechnologyChangeDto)
  technologies?: TechnologyChangeDto
}

export class JudgmentInputDto {
  @ApiProperty({ type: String, enum: JUDGMENTS, nullable: true })
  @IsIn([...JUDGMENTS, null])
  value: 'compliant' | 'noncompliant' | 'exception' | 'na' | null

  @ApiPropertyOptional({ maxLength: 2000 }) @IsOptional() @IsString() @MaxLength(2000) note?: string

  @ApiPropertyOptional({ type: [CitationRefDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => CitationRefDto)
  citations?: CitationRefDto[]
}

export class ExceptionInputDto {
  @ApiProperty({ enum: ['adr', 'own'] }) @IsIn(['adr', 'own']) kind: 'adr' | 'own'

  @ApiPropertyOptional({ type: CitationRefDto, description: 'kind = adr' })
  @IsOptional()
  @ValidateNested()
  @Type(() => CitationRefDto)
  adr?: CitationRefDto

  @ApiPropertyOptional({ minLength: 10, maxLength: 2000, description: 'kind = own' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string

  @ApiPropertyOptional({ format: 'date', description: 'kind = own, 승인일 + 12개월 이내' })
  @IsOptional()
  @IsString()
  @Matches(DAY)
  expiresOn?: string
}

export class JudgmentItemInputDto {
  @ApiProperty({ pattern: '^[KB]-\\d+$' }) @IsString() @Matches(ITEM_KEY) key: string

  @ApiPropertyOptional({ type: JudgmentInputDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => JudgmentInputDto)
  judgment?: JudgmentInputDto

  @ApiPropertyOptional({
    type: ExceptionInputDto,
    nullable: true,
    description: '판정 exception일 때 필수, null이면 지움',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => ExceptionInputDto)
  exception?: ExceptionInputDto | null
}

export class SaveJudgmentDto {
  @ApiPropertyOptional({ type: [JudgmentItemInputDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => JudgmentItemInputDto)
  items?: JudgmentItemInputDto[]

  @ApiPropertyOptional({ type: TechnologyChangeDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => TechnologyChangeDto)
  technologies?: TechnologyChangeDto
}

export class SelfCheckViewDto {
  @ApiProperty({ type: String, enum: ANSWERS, nullable: true }) answer: string | null
  @ApiProperty() note: string
  @ApiProperty({ type: [CmpLinkDto] }) links: CmpLinkDto[]
  @ApiProperty({ type: [CitationViewDto] }) citations: CitationViewDto[]
}

export class JudgmentViewDto {
  @ApiProperty({ type: String, enum: JUDGMENTS, nullable: true }) value: string | null
  @ApiProperty() note: string
  @ApiProperty({ type: [CitationViewDto] }) citations: CitationViewDto[]
}

export class ExceptionViewDto {
  @ApiProperty({ enum: ['adr', 'own'] }) kind: string
  @ApiPropertyOptional({ description: 'ADR-0046@v2' }) adr?: string
  @ApiPropertyOptional() reason?: string
  @ApiPropertyOptional({ format: 'date' }) expiresOn?: string
}

export class PrefillDto {
  @ApiProperty() from: string
  @ApiProperty() expired: boolean
}

export class CmpTechnologyRefDto {
  @ApiProperty() id: string
  @ApiProperty() name: string
}

export class AssessmentItemDto {
  @ApiProperty() key: string
  @ApiProperty({ enum: ['template', 'baseline'] }) kind: string
  @ApiProperty() question: string
  @ApiProperty({ type: String, nullable: true }) guide: string | null
  @ApiProperty() required: boolean
  @ApiProperty() evidenceRequired: boolean
  @ApiProperty({ type: String, enum: ARCHITECT_AREAS, nullable: true }) area: string | null
  @ApiProperty({ type: [CmpGroundDto] }) grounds: CmpGroundDto[]
  @ApiProperty({ type: CmpTechnologyRefDto, nullable: true }) technology: CmpTechnologyRefDto | null
  @ApiProperty({ type: String, enum: ['prohibited', 'sunset'], nullable: true }) level: string | null
  @ApiProperty({ type: String, nullable: true }) versionLabel: string | null
  @ApiProperty({ type: String, nullable: true, description: '예외 후보 ADR-0046@v2' }) adrCandidate:
    string | null
  @ApiProperty({ type: SelfCheckViewDto }) self: SelfCheckViewDto
  @ApiProperty({ type: JudgmentViewDto }) judgment: JudgmentViewDto
  @ApiProperty({ type: ExceptionViewDto, nullable: true }) exception: ExceptionViewDto | null
  @ApiProperty() differs: boolean
  @ApiProperty() groundChanged: boolean
  @ApiProperty({ type: PrefillDto, nullable: true }) prefill: PrefillDto | null
}

export class AssessmentTechnologyDto {
  @ApiProperty() id: string
  @ApiProperty() name: string
  @ApiProperty({ enum: ['adr', 'review', 'manual'] }) source: string
  @ApiProperty({ type: String, nullable: true }) from: string | null
}

export class RemovedTechnologyDto {
  @ApiProperty() id: string
  @ApiProperty() name: string
  @ApiProperty() reason: string
}

export class TemplateRefDto {
  @ApiProperty() id: string
  @ApiProperty() name: string
  @ApiProperty() versionNo: number
}

export class SelfCheckStateDto {
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) submittedAt: string | null
  @ApiProperty({ type: UserRefDto, nullable: true }) submittedBy: UserRefDto | null
  @ApiProperty() byArchitect: boolean
  @ApiProperty({ description: '자가 점검 담당이 있어 제출이 필요한지' }) required: boolean
}

export class EditableDto {
  @ApiProperty() selfCheck: boolean
  @ApiProperty() judgment: boolean
}

export class AssessmentVersionDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() status: string
  @ApiProperty() title: string
  @ApiProperty() citation: string
  @ApiProperty({ type: [AssessmentItemDto] }) items: AssessmentItemDto[]
  @ApiProperty({ type: [AssessmentTechnologyDto] }) technologies: AssessmentTechnologyDto[]
  @ApiProperty({ type: [RemovedTechnologyDto] }) removedTechnologies: RemovedTechnologyDto[]
  @ApiProperty({ type: TemplateRefDto }) template: TemplateRefDto
  @ApiProperty({ type: ApprovalLineDto }) approvalLine: ApprovalLineDto
  @ApiProperty({ type: SelfCheckStateDto }) selfCheck: SelfCheckStateDto
  @ApiProperty({ type: ScoreDto }) score: ScoreDto
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) needsReviewSince: string | null
  @ApiProperty({ type: [String] }) needsReviewCauses: string[]
  @ApiProperty() etag: string
  @ApiProperty({ type: EditableDto }) editable: EditableDto
}

export class CmpStageProgressDto {
  @ApiProperty() order: number
  @ApiProperty() name: string
  @ApiProperty({ type: String, enum: ARCHITECT_AREAS, nullable: true }) area: string | null
  @ApiProperty({ type: UserRefDto, nullable: true }) reviewer: UserRefDto | null
  @ApiProperty({ enum: ['pending', 'approved', 'rejected', 'waiting'] }) decision: string
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) decidedAt: string | null
  @ApiPropertyOptional({ type: String, nullable: true, description: '결재 의견(전체 열람자에게만)' })
  comment?: string | null
}

export class ProgressSystemDto {
  @ApiProperty() id: string
  @ApiProperty() name: string
  @ApiProperty() division: string
  @ApiProperty({ type: String, nullable: true, description: '병합 전 이름' }) originalName: string | null
}

export class ProgressCampaignDto {
  @ApiProperty() id: string
  @ApiProperty() name: string
  @ApiProperty({ format: 'date' }) dueOn: string
}

export class ActionCountsDto {
  @ApiProperty() open: number
  @ApiProperty() total: number
}

export class AssessmentProgressDto {
  @ApiProperty() code: string
  @ApiProperty() title: string
  @ApiProperty() versionNo: number
  @ApiProperty({ type: ProgressSystemDto }) system: ProgressSystemDto
  @ApiProperty({ type: ProgressCampaignDto, nullable: true, description: 'null = 수시' })
  campaign: ProgressCampaignDto | null
  @ApiProperty({ enum: STAGES }) stage: string
  @ApiProperty({ type: Number, nullable: true }) currentStage: number | null
  @ApiProperty() stageCount: number
  @ApiProperty({ type: [CmpStageProgressDto] }) stages: CmpStageProgressDto[]
  @ApiProperty({ type: Number, nullable: true }) rate: number | null
  @ApiProperty({ type: String, enum: GRADES, nullable: true }) grade: string | null
  @ApiProperty() exceptionCount: number
  @ApiProperty() needsReview: boolean
  @ApiProperty() overdue: boolean
  @ApiProperty({ type: ActionCountsDto }) actionCounts: ActionCountsDto
  @ApiProperty({ description: '시정 완료(FR-036)' }) actionsDone: boolean
  @ApiProperty({ format: 'date-time' }) updatedAt: string
}

export class ExceptionRowDto {
  @ApiProperty() assessmentCode: string
  @ApiProperty({ type: Number, nullable: true }) versionNo: number | null
  @ApiProperty() itemKey: string
  @ApiProperty({ enum: ['adr', 'own'] }) kind: string
  @ApiProperty({ type: String, nullable: true }) adr: string | null
  @ApiProperty({ type: String, nullable: true, description: '영업 응답에는 없음' }) reason: string | null
  @ApiProperty({ type: String, format: 'date', nullable: true }) expiresOn: string | null
  @ApiProperty() valid: boolean
  @ApiProperty() expiringSoon: boolean
}

export class VersionSummaryDto {
  @ApiProperty() versionNo: number
  @ApiProperty() status: string
  @ApiProperty({ type: String, nullable: true }) approvedAt: string | null
}

export class AssessmentPermissionsDto {
  @ApiProperty() selfCheck: boolean
  @ApiProperty() judge: boolean
  @ApiProperty() request: boolean
  @ApiProperty() manageRequest: boolean
  @ApiProperty() decide: boolean
  @ApiProperty() addAction: boolean
  @ApiProperty() revise: boolean
  @ApiProperty() discard: boolean
  @ApiProperty() reassign: boolean
  @ApiProperty() clearNeedsReview: boolean
  @ApiProperty() export: boolean
}

export class AssessmentDetailDto extends AssessmentProgressDto {
  @ApiProperty({ enum: ['detail', 'progress'] }) kind: string
  @ApiPropertyOptional({ type: UserRefDto }) assessor?: UserRefDto
  @ApiPropertyOptional({ type: UserRefDto, nullable: true }) selfChecker?: UserRefDto | null
  @ApiPropertyOptional({ type: AssessmentVersionDto }) version?: AssessmentVersionDto
  @ApiPropertyOptional() latestVersionNo?: number
  @ApiPropertyOptional({ type: [VersionSummaryDto] }) versions?: VersionSummaryDto[]
  @ApiPropertyOptional({ type: [ExceptionRowDto] }) exceptions?: ExceptionRowDto[]
  @ApiPropertyOptional({ type: AssessmentPermissionsDto }) permissions?: AssessmentPermissionsDto
}

export class ReturnSelfCheckDto extends ReasonInputDto {}

export class RequirementDto {
  @ApiProperty() key: string
  @ApiProperty() label: string
  @ApiProperty({ enum: ARCHITECT_AREAS }) area: string
  @ApiProperty({ type: [String] }) divisions: string[]
}

export class AssessmentReadinessDto {
  @ApiProperty({ type: [CmpReadinessItemDto] }) problems: CmpReadinessItemDto[]
  @ApiProperty({ type: [CmpReadinessItemDto] }) warnings: CmpReadinessItemDto[]
  @ApiProperty({ type: ScoreDto }) score: ScoreDto
  @ApiProperty({ type: [RequirementDto] }) requirements: RequirementDto[]
}

export class CmpStageCandidatesDto {
  @ApiProperty() order: number
  @ApiProperty() name: string
  @ApiProperty({ type: String, enum: ARCHITECT_AREAS, nullable: true }) area: string | null
  @ApiProperty({ type: [UserRefDto] }) candidates: UserRefDto[]
}

export class CmpStageAssignmentDto {
  @ApiProperty() @IsInt() @Min(1) order: number
  @ApiProperty({ format: 'uuid' }) @IsUUID() userId: string
}

export class CmpRequestStagesDto {
  @ApiProperty({ type: [CmpStageAssignmentDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => CmpStageAssignmentDto)
  stages: CmpStageAssignmentDto[]
}

export class CmpReplaceReviewerDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() userId: string
}

export class CmpDecideDto extends DecideDto {}

export class ReviewCompletionInputDto {
  @ApiProperty() @IsInt() @Min(1) versionNo: number
  @ApiProperty({ minLength: 10, maxLength: 2000 }) @IsString() @MinLength(10) @MaxLength(2000) comment: string
}

export class RevisedDto {
  @ApiProperty() versionNo: number
  @ApiProperty() created: boolean
}

/* ---------- 증빙 후보 ---------- */

export class EvidenceChecklistDto {
  @ApiProperty({ description: 'REV-0012@v1 C-3' }) citation: string
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() no: number
  @ApiProperty() gate: string
  @ApiProperty() question: string
  @ApiProperty({ type: String, enum: ANSWERS, nullable: true }) answer: string | null
  @ApiProperty() note: string
  @ApiProperty({ description: '같은 근거의 다른 버전 응답' }) otherVersion: boolean
}

export class EvidenceFindingDto {
  @ApiProperty({ description: 'REV-0012@v1 F-2' }) citation: string
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() no: number
  @ApiProperty() title: string
  @ApiProperty({ enum: ['high', 'medium', 'low'] }) severity: string
  @ApiProperty({ enum: ['open', 'resolved', 'closed', 'accepted'] }) status: string
}

export class EvidenceAdrDto {
  @ApiProperty({ description: 'ADR-0046@v2' }) citation: string
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() title: string
  @ApiProperty({ type: String, nullable: true }) exceptionReason: string | null
}

export class PreviousExceptionDto {
  @ApiProperty() from: string
  @ApiProperty({ enum: ['adr', 'own'] }) kind: string
  @ApiProperty({ type: String, nullable: true }) adr: string | null
  @ApiProperty({ type: String, format: 'date', nullable: true }) expiresOn: string | null
  @ApiProperty() expired: boolean
}

export class EvidenceCandidatesDto {
  @ApiProperty() key: string
  @ApiProperty({ type: [EvidenceChecklistDto] }) checklist: EvidenceChecklistDto[]
  @ApiProperty({ type: [EvidenceFindingDto] }) findings: EvidenceFindingDto[]
  @ApiProperty({ type: [EvidenceAdrDto] }) adrs: EvidenceAdrDto[]
  @ApiProperty({ type: PreviousExceptionDto, nullable: true }) previousException: PreviousExceptionDto | null
}

export class EvidenceQueryDto {
  @ApiPropertyOptional({ pattern: '^[KB]-\\d+$' }) @IsOptional() @IsString() @Matches(ITEM_KEY) key?: string
}

/* ---------- 시정 조치 ---------- */

export class ActionInputDto {
  @ApiProperty({ maxLength: 120 }) @IsString() @MaxLength(120) title: string
  @ApiPropertyOptional({ maxLength: 5000 }) @IsOptional() @IsString() @MaxLength(5000) body?: string

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  @Matches(ITEM_KEY, { each: true })
  itemKeys: string[]

  @ApiProperty({ format: 'uuid' }) @IsUUID() assigneeId: string
  @ApiProperty({ format: 'date' }) @IsString() @Matches(DAY) dueOn: string
}

export class ActionTransitionDto {
  @ApiProperty({ enum: ['resolve', 'close', 'reopen'] }) @IsIn(['resolve', 'close', 'reopen']) action:
    'resolve' | 'close' | 'reopen'

  @ApiPropertyOptional({ maxLength: 2000 }) @IsOptional() @IsString() @MaxLength(2000) note?: string

  @ApiPropertyOptional({ type: [CmpLinkDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => CmpLinkDto)
  links?: CmpLinkDto[]
}

export class ActionEventDto {
  @ApiProperty({ enum: ['created', 'updated', 'resolved', 'closed', 'reopened', 'reassigned'] }) kind: string
  @ApiProperty({ type: UserRefDto }) actor: UserRefDto
  @ApiProperty({ type: String, nullable: true }) note: string | null
  @ApiProperty({ type: [CmpLinkDto] }) links: CmpLinkDto[]
  @ApiProperty({ format: 'date-time' }) at: string
}

export class ActionDto {
  @ApiProperty() no: number
  @ApiProperty({ description: 'CMP-0031@v1 A-1 제목' }) citation: string
  @ApiProperty() title: string
  @ApiProperty() body: string
  @ApiProperty({ type: [String] }) itemKeys: string[]
  @ApiProperty({ enum: ACTION_STATUSES }) status: string
  @ApiProperty({ type: UserRefDto }) assignee: UserRefDto
  @ApiProperty({ format: 'date' }) dueOn: string
  @ApiProperty() overdue: boolean
  @ApiProperty({ type: UserRefDto }) createdBy: UserRefDto
  @ApiProperty({ format: 'date-time' }) createdAt: string
  @ApiProperty({ type: [ActionEventDto] }) events: ActionEventDto[]
  @ApiPropertyOptional({ description: '전이 응답에서 평가의 시정 완료' }) actionsDone?: boolean
}

export class ActionRowDto {
  @ApiProperty() assessmentCode: string
  @ApiProperty() no: number
  @ApiProperty({ type: String, nullable: true, description: '영업 응답에는 없음' }) title: string | null
  @ApiProperty({ enum: ACTION_STATUSES }) status: string
  @ApiProperty({ type: UserRefDto, nullable: true }) assignee: UserRefDto | null
  @ApiProperty({ format: 'date' }) dueOn: string
  @ApiProperty() overdue: boolean
}

/* ---------- 목록·현황 ---------- */

export class ListAssessmentsQueryDto {
  @ApiPropertyOptional({ description: 'uuid 또는 adhoc(수시)' }) @IsOptional() @IsString() campaignId?: string
  @ApiPropertyOptional() @IsOptional() @IsString() division?: string
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() systemId?: string
  @ApiPropertyOptional({ enum: STAGES }) @IsOptional() @IsIn(STAGES) stage?: string
  @ApiPropertyOptional({ enum: [...GRADES, 'none'] }) @IsOptional() @IsIn([...GRADES, 'none']) grade?: string
  @ApiPropertyOptional() @IsOptional() @Transform(toBool) @IsBoolean() needsReview?: boolean
  @ApiPropertyOptional() @IsOptional() @Transform(toBool) @IsBoolean() openActions?: boolean
  @ApiPropertyOptional() @IsOptional() @Transform(toBool) @IsBoolean() overdue?: boolean
  @ApiPropertyOptional({ description: '기한 지난 시정 조치가 있는 평가' })
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  overdueActions?: boolean
  @ApiPropertyOptional({ format: 'date', description: '만든 날짜 시작(수시 기간)' })
  @IsOptional()
  @IsString()
  @Matches(DAY)
  from?: string
  @ApiPropertyOptional({ format: 'date' }) @IsOptional() @IsString() @Matches(DAY) to?: string
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(40) groundCode?: string
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) groundItemNo?: number
  @ApiPropertyOptional({ maxLength: 100 }) @IsOptional() @IsString() @MaxLength(100) q?: string
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number
}

export class AssessmentListItemDto extends AssessmentProgressDto {
  @ApiProperty({ description: '전체 내용을 볼 수 있는지(영업이면 false)' }) full: boolean
}

export class AssessmentPageDto {
  @ApiProperty({ type: [AssessmentListItemDto] }) items: AssessmentListItemDto[]
  @ApiProperty() total: number
  @ApiProperty() page: number
  @ApiProperty() limit: number
}

export class CmpCompareQueryDto {
  @ApiProperty() @Type(() => Number) @IsInt() @Min(1) from: number
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) to?: number
  @ApiPropertyOptional({ pattern: '^CMP-\\d{4,}$' })
  @IsOptional()
  @IsString()
  @Matches(/^CMP-\d{4,}$/)
  other?: string
}

export class CompareSideDto {
  @ApiProperty() citation: string
  @ApiProperty({ type: ScoreDto }) score: ScoreDto
}

export class CompareItemDto {
  @ApiProperty() key: string
  @ApiProperty() question: string
  @ApiProperty({ type: String, nullable: true }) before: string | null
  @ApiProperty({ type: String, nullable: true }) after: string | null
  @ApiProperty({ enum: ['same', 'changed', 'added', 'removed'] }) change: string
}

export class CompareTechnologiesDto {
  @ApiProperty({ type: [String] }) added: string[]
  @ApiProperty({ type: [String] }) removed: string[]
}

export class AssessmentCompareDto {
  @ApiProperty({ type: CompareSideDto }) from: CompareSideDto
  @ApiProperty({ type: CompareSideDto }) to: CompareSideDto
  @ApiProperty({ type: [CompareItemDto] }) items: CompareItemDto[]
  @ApiProperty({ type: CompareTechnologiesDto }) technologies: CompareTechnologiesDto
}

export class ExportQueryDto {
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) versionNo?: number
}

export class ExportStampDto {
  @ApiProperty({ type: UserRefDto }) exportedBy: UserRefDto
  @ApiProperty({ format: 'date-time' }) exportedAt: string
  @ApiProperty() watermark: string
}

export class GradeCountsDto {
  @ApiProperty() compliant: number
  @ApiProperty() partial: number
  @ApiProperty() noncompliant: number
  @ApiProperty() none: number
}

export class DivisionSummaryDto {
  @ApiProperty() division: string
  @ApiProperty({ type: 'object', additionalProperties: { type: 'integer' } }) progress: Record<string, number>
  @ApiProperty({ type: GradeCountsDto }) grades: GradeCountsDto
  @ApiProperty({ type: Number, nullable: true }) averageRate: number | null
}

export class TopGroundDto {
  @ApiProperty() code: string
  @ApiProperty({ type: Number, nullable: true }) itemNo: number | null
  @ApiProperty() label: string
  @ApiProperty({ type: String, nullable: true }) title: string | null
  @ApiProperty() count: number
}

export class DashboardDto {
  @ApiProperty({ type: 'object', additionalProperties: { type: 'integer' } }) progress: Record<string, number>
  @ApiProperty() total: number
  @ApiProperty() incompleteAtClose: number
  @ApiProperty({ type: GradeCountsDto }) grades: GradeCountsDto
  @ApiProperty({ type: Number, nullable: true }) averageRate: number | null
  @ApiProperty({ type: [DivisionSummaryDto] }) byDivision: DivisionSummaryDto[]
  @ApiProperty({ type: [TopGroundDto] }) topGrounds: TopGroundDto[]
  @ApiProperty({ type: [ExceptionRowDto] }) expiringExceptions: ExceptionRowDto[]
  @ApiProperty({ type: [ActionRowDto] }) overdueActions: ActionRowDto[]
}

export class DashboardQueryDto {
  @ApiPropertyOptional({ description: 'uuid 또는 adhoc(수시)' })
  @IsOptional()
  @Matches(/^(adhoc|[0-9a-f-]{36})$/)
  campaignId?: string
  @ApiPropertyOptional({ format: 'date' }) @IsOptional() @IsString() @Matches(DAY) from?: string
  @ApiPropertyOptional({ format: 'date' }) @IsOptional() @IsString() @Matches(DAY) to?: string
  @ApiPropertyOptional() @IsOptional() @IsString() division?: string
}

export class GroundJudgmentsQueryDto {
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) itemNo?: number
  @ApiPropertyOptional({ enum: ['noncompliant', 'exception'] })
  @IsOptional()
  @IsIn(['noncompliant', 'exception'])
  value?: 'noncompliant' | 'exception'
}

export class GroundJudgmentDto {
  @ApiProperty({ type: AssessmentProgressDto }) assessment: AssessmentProgressDto
  @ApiProperty() itemKey: string
  @ApiProperty({ enum: ['noncompliant', 'exception'] }) value: string
  @ApiProperty() groundVersionNo: number
}

export class GroundJudgmentsDto {
  @ApiProperty() noncompliant: number
  @ApiProperty() exception: number
  @ApiProperty({ type: [GroundJudgmentDto] }) items: GroundJudgmentDto[]
}

export class SystemComplianceDto {
  @ApiProperty({ type: ProgressSystemDto }) system: ProgressSystemDto
  @ApiProperty({ type: [AssessmentProgressDto] }) trend: AssessmentProgressDto[]
  @ApiProperty({ type: [AssessmentProgressDto], description: '진행 중(미승인) 평가' })
  inProgress: AssessmentProgressDto[]
  @ApiProperty({ type: [ExceptionRowDto] }) exceptions: ExceptionRowDto[]
  @ApiProperty({ type: [ActionRowDto] }) actions: ActionRowDto[]
}

export class CampaignSummaryDto {
  @ApiProperty({ type: CampaignDto }) campaign: CampaignDto
  @ApiProperty({ type: [DivisionSummaryDto] }) divisions: DivisionSummaryDto[]
  @ApiProperty({ type: [AssessmentProgressDto] }) rows: AssessmentProgressDto[]
  @ApiProperty({ type: ExportStampDto }) stamp: ExportStampDto
}
