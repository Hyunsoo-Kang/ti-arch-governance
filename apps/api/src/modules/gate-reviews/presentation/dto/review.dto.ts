import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { PROJECT_FILTER, PROJECT_KEY } from '../../../../shared/http/project-key.js'
import { ProjectRefDto } from '../../../taxonomy/index.js'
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
import { ARCHITECT_AREAS, DIVISION_CODES } from '../../../../shared/authz/index.js'
import { UserRefDto } from '../../../artifacts/index.js'
import { DecideDto } from '../../../reviews/index.js'

const toBool = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value
const LIST_STATUSES = ['draft', 'in_review', 'approved', 'rejected', 'discarded'] as const
const VERSION_STATUSES = [
  'draft',
  'in_review',
  'approved',
  'rejected',
  'waived',
  'superseded',
  'deprecated',
] as const
const PROGRESS_STATUSES = [...VERSION_STATUSES, 'discarded'] as const
const RESULTS = ['pass', 'conditional'] as const
const ANSWERS = ['met', 'unmet', 'na'] as const
const SEVERITIES = ['high', 'medium', 'low'] as const
const FINDING_STATUSES = ['open', 'resolved', 'closed', 'accepted'] as const
const FINDING_ACTIONS = ['resolve', 'close', 'reopen', 'accept'] as const
const GATE_STATES = [
  'not_requested',
  'draft',
  'waiting_previous',
  'in_review',
  'rejected',
  'conditional',
  'pass',
  'discarded',
] as const
const MONTH = /^\d{4}-\d{2}(-\d{2})?$/
const DAY = /^\d{4}-\d{2}-\d{2}$/

/* ---------- 공통 ---------- */

export class ReviewLinkDto {
  @ApiProperty({ maxLength: 80 })
  @IsString()
  @MaxLength(80)
  name: string

  @ApiProperty({ maxLength: 500, pattern: '^https?://' })
  @IsString()
  @MaxLength(500)
  @Matches(/^https?:\/\//)
  url: string
}

export class GroundRefDto {
  @ApiProperty({ description: 'PRN-·BSL-·ADR- 코드' })
  @IsString()
  @Matches(/^(PRN|BSL|ADR)(-(AA|TA|DA))?-\d{4,}$/)
  code: string

  @ApiProperty() @IsInt() @Min(1) versionNo: number

  @ApiPropertyOptional({ description: '기준선 항목 번호' })
  @IsOptional()
  @IsInt()
  @Min(1)
  itemNo?: number
}

export class CitationDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiPropertyOptional() itemNo?: number
  @ApiProperty({ description: '예: BSL-TA-0003@v2 #7' }) label: string
  @ApiProperty({ type: String, nullable: true }) title: string | null
  @ApiProperty({ type: Number, nullable: true }) latestVersionNo: number | null
  @ApiProperty({ description: '대체·폐기되어 더는 현재 버전이 아님' }) retired: boolean
}

/* ---------- 게이트·템플릿 ---------- */

export class GateDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty({ type: String, nullable: true }) description: string | null
  @ApiProperty() sortOrder: number
  @ApiProperty() skippable: boolean
  @ApiProperty() active: boolean
  @ApiProperty({ type: Number, nullable: true }) checklistVersionNo: number | null
  @ApiProperty({ type: Number, nullable: true }) approvalLineVersionNo: number | null
}

export class CreateGateDto {
  @ApiProperty({ maxLength: 40 }) @IsString() @MaxLength(40) name: string

  @ApiPropertyOptional({ type: String, maxLength: 500, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null

  @ApiPropertyOptional() @IsOptional() @IsBoolean() skippable?: boolean
}

export class UpdateGateDto {
  @ApiPropertyOptional({ maxLength: 40 }) @IsOptional() @IsString() @MaxLength(40) name?: string

  @ApiPropertyOptional({ type: String, maxLength: 500, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null

  @ApiPropertyOptional() @IsOptional() @IsBoolean() skippable?: boolean
  @ApiPropertyOptional({ description: 'false면 사용 중지(삭제는 없음)' })
  @IsOptional()
  @IsBoolean()
  active?: boolean
}

export class ReorderGatesDto {
  @ApiProperty({ type: [String], format: 'uuid' })
  @IsArray()
  @IsUUID('all', { each: true })
  gateIds: string[]
}

export class ChecklistItemInputDto {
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

  @ApiPropertyOptional({ type: [GroundRefDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => GroundRefDto)
  grounds?: GroundRefDto[]
}

export class PublishChecklistDto {
  @ApiProperty({ type: [ChecklistItemInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ChecklistItemInputDto)
  items: ChecklistItemInputDto[]
}

export class ChecklistItemDto {
  @ApiProperty() no: number
  @ApiProperty() question: string
  @ApiProperty({ type: String, nullable: true }) guide: string | null
  @ApiProperty() required: boolean
  @ApiProperty() evidenceRequired: boolean
  @ApiProperty({ type: [CitationDto] }) grounds: CitationDto[]
  @ApiPropertyOptional({ description: '근거가 대체·폐기됨' }) groundChanged?: boolean
}

export class ChecklistVersionDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ format: 'uuid' }) gateId: string
  @ApiProperty() versionNo: number
  @ApiProperty({ type: [ChecklistItemDto] }) items: ChecklistItemDto[]
  @ApiProperty({ format: 'date-time' }) createdAt: string
}

export class StageInputDto {
  @ApiProperty({ maxLength: 40 }) @IsString() @MaxLength(40) name: string

  @ApiProperty({
    enum: ARCHITECT_AREAS,
    enumName: 'ArchitectArea',
    nullable: true,
    description: 'null이면 영역 무관',
  })
  @IsOptional()
  @IsIn([...ARCHITECT_AREAS, null])
  area: (typeof ARCHITECT_AREAS)[number] | null
}

export class PublishApprovalLineDto {
  @ApiProperty({ type: [StageInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => StageInputDto)
  stages: StageInputDto[]
}

export class StageDto {
  @ApiProperty() order: number
  @ApiProperty() name: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea', nullable: true })
  area: (typeof ARCHITECT_AREAS)[number] | null
}

export class ApprovalLineVersionDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ format: 'uuid' }) gateId: string
  @ApiProperty() versionNo: number
  @ApiProperty({ type: [StageDto] }) stages: StageDto[]
  @ApiProperty({ format: 'date-time' }) createdAt: string
}

export class TemplateVersionQueryDto {
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) versionNo?: number
}

/* ---------- 회차 ---------- */

export class CycleDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ format: 'uuid' }) systemId: string
  @ApiProperty() name: string
  @ApiPropertyOptional({ description: '병합으로 이름이 겹치면 "이름 (원래 시스템)"' }) label?: string
  @ApiProperty({ type: String, nullable: true, format: 'date' }) startsOn: string | null
  @ApiProperty({ type: String, nullable: true, format: 'date' }) endsOn: string | null
  @ApiProperty({ enum: ['open', 'closed'] }) status: 'open' | 'closed'
}

export class NewCycleDto {
  @ApiProperty({ maxLength: 60 }) @IsString() @MinLength(1) @MaxLength(60) name: string

  @ApiPropertyOptional({ description: '연-월(YYYY-MM)' })
  @IsOptional()
  @Matches(MONTH)
  startsOn?: string

  @ApiPropertyOptional({ description: '연-월(YYYY-MM)' })
  @IsOptional()
  @Matches(MONTH)
  endsOn?: string
}

export class UpdateCycleDto {
  @ApiPropertyOptional({ maxLength: 60 }) @IsOptional() @IsString() @MaxLength(60) name?: string

  @ApiPropertyOptional({ type: String, nullable: true, description: '연-월(YYYY-MM)' })
  @IsOptional()
  @Matches(MONTH)
  startsOn?: string | null
  @ApiPropertyOptional({ type: String, nullable: true, description: '연-월(YYYY-MM)' })
  @IsOptional()
  @Matches(MONTH)
  endsOn?: string | null
  @ApiPropertyOptional({ enum: ['open', 'closed'] }) @IsOptional() @IsIn(['open', 'closed']) status?:
    'open' | 'closed'
}

/* ---------- 리뷰 ---------- */

export class CreateReviewDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() systemId: string
  @ApiProperty({ format: 'uuid' }) @IsUUID() gateId: string

  @ApiPropertyOptional({ format: 'uuid', description: '없으면 newCycle 필수' })
  @IsOptional()
  @IsUUID()
  cycleId?: string

  @ApiPropertyOptional({ type: NewCycleDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => NewCycleDto)
  newCycle?: NewCycleDto

  @ApiPropertyOptional({ maxLength: 120 }) @IsOptional() @IsString() @MaxLength(120) title?: string
  @ApiPropertyOptional({ description: '007 프로젝트 `{부문}/{코드}`' })
  @IsOptional()
  @Matches(PROJECT_KEY)
  projectCode?: string
}

export class CreatedReviewDto {
  @ApiProperty() code: string
}

export class AnswerDto {
  @ApiProperty() @IsInt() @Min(1) itemNo: number

  @ApiProperty({ enum: ANSWERS, nullable: true })
  @IsOptional()
  @IsIn([...ANSWERS, null])
  answer: (typeof ANSWERS)[number] | null

  @ApiProperty({ maxLength: 2000 }) @IsString() @MaxLength(2000) note: string

  @ApiProperty({ type: [ReviewLinkDto] })
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => ReviewLinkDto)
  evidence: ReviewLinkDto[]
}

export class SaveReviewDraftDto {
  @ApiProperty({ maxLength: 120 }) @IsString() @MaxLength(120) title: string
  @ApiProperty({ maxLength: 20000 }) @IsString() @MaxLength(20000) summary: string

  @ApiProperty({ type: [String], format: 'uuid' })
  @IsArray()
  @ArrayMaxSize(30)
  @IsUUID('all', { each: true })
  technologyIds: string[]

  @ApiProperty({ type: [ReviewLinkDto] })
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => ReviewLinkDto)
  links: ReviewLinkDto[]

  @ApiProperty({ type: [AnswerDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AnswerDto)
  answers: AnswerDto[]

  @ApiProperty({ type: [GroundRefDto] })
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => GroundRefDto)
  grounds: GroundRefDto[]
}

export class RevBodyDto {
  @ApiProperty() summary: string
  @ApiProperty({ type: [String] }) technologyIds: string[]
  @ApiProperty({ type: [ReviewLinkDto] }) links: ReviewLinkDto[]
  @ApiProperty({ type: [AnswerDto] }) answers: AnswerDto[]
  @ApiProperty({ enum: DIVISION_CODES, enumName: 'DivisionCode' }) division: (typeof DIVISION_CODES)[number]
}

export class AnswerSummaryDto {
  @ApiProperty() met: number
  @ApiProperty() unmet: number
  @ApiProperty() na: number
  @ApiProperty() unanswered: number
}

export class ReviewTechnologyRefDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
}

export class ReviewVersionDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty({ enum: VERSION_STATUSES, enumName: 'VersionStatus' })
  status: (typeof VERSION_STATUSES)[number]
  @ApiProperty() title: string
  @ApiProperty({ type: RevBodyDto }) body: RevBodyDto
  @ApiProperty({ type: [CitationDto] }) grounds: CitationDto[]
  @ApiProperty({ type: [ReviewTechnologyRefDto] }) technologies: ReviewTechnologyRefDto[]
  @ApiProperty({ type: ChecklistVersionDto }) checklist: ChecklistVersionDto
  @ApiProperty({ type: ApprovalLineVersionDto }) approvalLine: ApprovalLineVersionDto
  @ApiProperty({ type: AnswerSummaryDto }) answerSummary: AnswerSummaryDto
  @ApiProperty({ type: String, nullable: true, format: 'date-time' }) needsReviewSince: string | null
  @ApiProperty({ type: [String], description: '재검토 이유(인용 근거의 개정·대체·폐기)' })
  needsReviewCauses: string[]
  @ApiProperty() etag: string
  @ApiProperty() editable: boolean
}

export class StageProgressDto {
  @ApiProperty() order: number
  @ApiProperty() name: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea', nullable: true })
  area: (typeof ARCHITECT_AREAS)[number] | null
  @ApiProperty({ type: UserRefDto, nullable: true }) reviewer: UserRefDto | null
  @ApiProperty({ enum: ['pending', 'approved', 'rejected', 'waiting'] })
  decision: 'pending' | 'approved' | 'rejected' | 'waiting'
  @ApiProperty({ type: String, nullable: true, format: 'date-time' }) decidedAt: string | null
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: '결재 의견(상세 kind = detail에만, 영업 진행 모양·목록에는 없음)',
  })
  comment?: string | null
}

export class ReviewSystemRefDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty() division: string
}

export class GateRefDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
}

export class SeverityCountsDto {
  @ApiProperty() high: number
  @ApiProperty() medium: number
  @ApiProperty() low: number
}

export class FindingCountsDto {
  @ApiProperty({ type: SeverityCountsDto }) open: SeverityCountsDto
  @ApiProperty() total: number
}

/** 영업에게도 주는 진행 모양(본문·응답·지적 내용·댓글 없음, FR-031) */
export class ReviewProgressDto {
  @ApiProperty() code: string
  @ApiProperty() title: string
  @ApiProperty() versionNo: number
  @ApiProperty({ type: ReviewSystemRefDto }) system: ReviewSystemRefDto
  @ApiProperty({ type: CycleDto }) cycle: CycleDto
  @ApiProperty({ type: GateRefDto }) gate: GateRefDto
  @ApiProperty({ type: ProjectRefDto, nullable: true }) project: ProjectRefDto | null
  @ApiProperty({ enum: PROGRESS_STATUSES }) status: (typeof PROGRESS_STATUSES)[number]
  @ApiProperty({ type: Number, nullable: true }) currentStage: number | null
  @ApiProperty() stageCount: number
  @ApiProperty({ type: [StageProgressDto] }) stages: StageProgressDto[]
  @ApiProperty({ enum: RESULTS, nullable: true }) result: (typeof RESULTS)[number] | null
  @ApiProperty() needsReview: boolean
  @ApiProperty({ type: FindingCountsDto }) findingCounts: FindingCountsDto
  @ApiProperty({ format: 'date-time' }) updatedAt: string
}

export class ReviewPermissionsDto {
  @ApiProperty() edit: boolean
  @ApiProperty() request: boolean
  @ApiProperty({ description: '결재 요청 철회·단계 결재자 재지정 (FR-020)' }) manageRequest: boolean
  @ApiProperty() decide: boolean
  @ApiProperty() addFinding: boolean
  @ApiProperty() revise: boolean
  @ApiProperty() discard: boolean
  @ApiProperty() clearNeedsReview: boolean
  @ApiProperty({ description: '최신 버전에 댓글 쓰기' }) comment: boolean
  @ApiProperty() export: boolean
}

export class ReviewVersionRefDto {
  @ApiProperty() versionNo: number
  @ApiProperty({ enum: VERSION_STATUSES, enumName: 'VersionStatus' })
  status: (typeof VERSION_STATUSES)[number]
  @ApiProperty({ type: String, nullable: true, format: 'date-time' }) approvedAt: string | null
}

/** 상세: kind = detail이면 전체, progress면 진행만(영업) */
export class ReviewDetailDto extends ReviewProgressDto {
  @ApiProperty({ enum: ['detail', 'progress'] }) kind: 'detail' | 'progress'
  @ApiPropertyOptional({ type: UserRefDto }) owner?: UserRefDto
  @ApiPropertyOptional({ type: ReviewVersionDto }) version?: ReviewVersionDto
  @ApiPropertyOptional({ type: [ReviewVersionRefDto] }) versions?: ReviewVersionRefDto[]
  @ApiPropertyOptional({ type: ReviewPermissionsDto }) permissions?: ReviewPermissionsDto
}

export class ReviewPageDto {
  @ApiProperty({ type: [ReviewProgressDto] }) items: ReviewProgressDto[]
  @ApiProperty() total: number
  @ApiProperty() page: number
  @ApiProperty() limit: number
}

export class ListReviewsQueryDto {
  @ApiPropertyOptional({ enum: LIST_STATUSES })
  @IsOptional()
  @IsIn(LIST_STATUSES)
  status?: (typeof LIST_STATUSES)[number]
  @ApiPropertyOptional({ enum: RESULTS }) @IsOptional() @IsIn(RESULTS) result?: (typeof RESULTS)[number]
  @ApiPropertyOptional({ enum: DIVISION_CODES })
  @IsOptional()
  @IsIn(DIVISION_CODES)
  division?: (typeof DIVISION_CODES)[number]
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() systemId?: string
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() cycleId?: string
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() gateId?: string
  @ApiPropertyOptional() @IsOptional() @Transform(toBool) @IsBoolean() needsReview?: boolean
  @ApiPropertyOptional() @IsOptional() @Transform(toBool) @IsBoolean() openFindings?: boolean
  @ApiPropertyOptional({ maxLength: 100 }) @IsOptional() @IsString() @MaxLength(100) q?: string
  @ApiPropertyOptional({ description: '007 프로젝트 `{부문}/{코드}` 또는 none' })
  @IsOptional()
  @Matches(PROJECT_FILTER)
  project?: string
  @ApiPropertyOptional({ default: 1 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number
  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number
}

export class ReadinessItemDto {
  @ApiProperty() code: string
  @ApiProperty() message: string
  @ApiPropertyOptional({ type: [Number] }) itemNos?: number[]
}

export class BaselineRefDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
}

export class ReviewConflictDto {
  @ApiProperty({ format: 'uuid' }) technologyId: string
  @ApiProperty() citation: string
  @ApiProperty({ enum: ['prohibited', 'sunset'] }) level: 'prohibited' | 'sunset'
  @ApiProperty() versionLabel: string
  @ApiProperty({ type: BaselineRefDto }) baseline: BaselineRefDto
}

export class ReadinessDto {
  @ApiProperty({ type: [ReadinessItemDto] }) problems: ReadinessItemDto[]
  @ApiProperty({ type: [ReadinessItemDto] }) warnings: ReadinessItemDto[]
  @ApiProperty({ type: [ReviewConflictDto] }) conflicts: ReviewConflictDto[]
}

export class StageCandidatesDto {
  @ApiProperty() order: number
  @ApiProperty() name: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea', nullable: true })
  area: (typeof ARCHITECT_AREAS)[number] | null
  @ApiProperty({ type: [UserRefDto] }) candidates: UserRefDto[]
}

export class StageAssignmentDto {
  @ApiProperty() @IsInt() @Min(1) order: number
  @ApiProperty({ format: 'uuid' }) @IsUUID() userId: string
}

export class RequestStagesDto {
  @ApiProperty({ type: [StageAssignmentDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => StageAssignmentDto)
  stages: StageAssignmentDto[]
}

export class ReplaceStageReviewerDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() userId: string
}

export class ReviewDecideDto extends DecideDto {
  @ApiPropertyOptional({ enum: RESULTS, description: '마지막 단계 승인 시 필수' })
  @IsOptional()
  @IsIn(RESULTS)
  result?: (typeof RESULTS)[number]
}

export class ReasonDto {
  @ApiProperty({ minLength: 10, maxLength: 2000 }) @IsString() @MinLength(10) @MaxLength(2000) reason: string
}

export class ReviewCompletionDto {
  @ApiProperty({ minLength: 10, maxLength: 2000 }) @IsString() @MinLength(10) @MaxLength(2000) comment: string
  @ApiProperty() @IsInt() @Min(1) versionNo: number
}

export class CompareQueryDto {
  @ApiProperty() @Type(() => Number) @IsInt() @Min(1) from: number
  @ApiProperty() @Type(() => Number) @IsInt() @Min(1) to: number
}

export class AnswerChangeDto {
  @ApiProperty() itemNo: number
  @ApiProperty({ type: AnswerDto, nullable: true }) before: AnswerDto | null
  @ApiProperty({ type: AnswerDto, nullable: true }) after: AnswerDto | null
}

export class TextChangeDto {
  @ApiProperty() before: string
  @ApiProperty() after: string
}

export class ListChangeDto {
  @ApiProperty({ type: [String] }) added: string[]
  @ApiProperty({ type: [String] }) removed: string[]
}

export class ReviewCompareDto {
  @ApiProperty() from: number
  @ApiProperty() to: number
  @ApiProperty({ type: TextChangeDto }) title: TextChangeDto
  @ApiProperty({ type: TextChangeDto }) summary: TextChangeDto
  @ApiProperty({ type: [AnswerChangeDto] }) answers: AnswerChangeDto[]
  @ApiProperty({ type: ListChangeDto }) grounds: ListChangeDto
  @ApiProperty({ type: ListChangeDto }) technologies: ListChangeDto
}

export class ReviewExportDto {
  @ApiProperty() @IsInt() @Min(1) versionNo: number
}

export class ReviewExportResultDto {
  @ApiProperty({ format: 'uuid' }) exportId: string
  @ApiProperty({ format: 'date-time' }) exportedAt: string
  @ApiProperty({ type: UserRefDto }) exporter: UserRefDto
}

export class GateStatusDto {
  @ApiProperty({ type: GateRefDto }) gate: GateRefDto
  @ApiProperty({ enum: GATE_STATES }) state: (typeof GATE_STATES)[number]
  @ApiProperty({ type: ReviewProgressDto, nullable: true }) review: ReviewProgressDto | null
}

export class GroundCandidatesQueryDto {
  @ApiPropertyOptional({ maxLength: 100 }) @IsOptional() @IsString() @MaxLength(100) q?: string
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() systemId?: string
}

export class ReviewGroundCandidateDto {
  @ApiProperty() code: string
  @ApiProperty({ enum: ['PRN', 'BSL', 'ADR'] }) type: 'PRN' | 'BSL' | 'ADR'
  @ApiProperty() versionNo: number
  @ApiProperty() title: string
  @ApiProperty({ description: '이 리뷰 시스템을 대상으로 한 ADR' }) forSystem: boolean
}

/* ---------- 지적사항 ---------- */

export class FindingInputDto {
  @ApiProperty({ maxLength: 120 }) @IsString() @MaxLength(120) title: string
  @ApiPropertyOptional({ maxLength: 5000 }) @IsOptional() @IsString() @MaxLength(5000) body?: string
  @ApiProperty({ enum: SEVERITIES }) @IsIn(SEVERITIES) severity: (typeof SEVERITIES)[number]

  @ApiPropertyOptional({ type: [GroundRefDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => GroundRefDto)
  grounds?: GroundRefDto[]

  @ApiPropertyOptional({ type: [Number] })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  checklistItemNos?: number[]

  @ApiProperty({ format: 'uuid' }) @IsUUID() assigneeId: string

  @ApiPropertyOptional({ type: String, nullable: true, format: 'date' })
  @IsOptional()
  @Matches(DAY)
  dueOn?: string | null
}

export class UpdateFindingDto {
  @ApiPropertyOptional({ maxLength: 120 }) @IsOptional() @IsString() @MaxLength(120) title?: string
  @ApiPropertyOptional({ maxLength: 5000 }) @IsOptional() @IsString() @MaxLength(5000) body?: string
  @ApiPropertyOptional({ enum: SEVERITIES })
  @IsOptional()
  @IsIn(SEVERITIES)
  severity?: (typeof SEVERITIES)[number]

  @ApiPropertyOptional({ type: [GroundRefDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => GroundRefDto)
  grounds?: GroundRefDto[]

  @ApiPropertyOptional({ type: [Number] })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  checklistItemNos?: number[]

  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() assigneeId?: string

  @ApiPropertyOptional({ type: String, nullable: true, format: 'date' })
  @IsOptional()
  @Matches(DAY)
  dueOn?: string | null
}

export class FindingTransitionDto {
  @ApiProperty({ enum: FINDING_ACTIONS }) @IsIn(FINDING_ACTIONS) action: (typeof FINDING_ACTIONS)[number]

  @ApiPropertyOptional({ maxLength: 2000, description: '조치함 10자 이상, 다시 열기·수용 사유 필수' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string

  @ApiPropertyOptional({ type: [ReviewLinkDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => ReviewLinkDto)
  evidence?: ReviewLinkDto[]
}

export class FindingEventDto {
  @ApiProperty() kind: string
  @ApiProperty({ type: UserRefDto }) actor: UserRefDto
  @ApiProperty({ type: String, nullable: true }) note: string | null
  @ApiProperty({ type: [ReviewLinkDto] }) evidence: ReviewLinkDto[]
  @ApiProperty({ format: 'date-time' }) at: string
}

export class FindingDto {
  @ApiProperty() no: number
  @ApiProperty() title: string
  @ApiProperty() body: string
  @ApiProperty({ enum: SEVERITIES }) severity: (typeof SEVERITIES)[number]
  @ApiProperty({ enum: FINDING_STATUSES }) status: (typeof FINDING_STATUSES)[number]
  @ApiProperty({ type: [CitationDto] }) grounds: CitationDto[]
  @ApiProperty({ type: [Number] }) checklistItemNos: number[]
  @ApiProperty({ type: UserRefDto }) assignee: UserRefDto
  @ApiProperty({ type: String, nullable: true, format: 'date' }) dueOn: string | null
  @ApiProperty() overdue: boolean
  @ApiProperty({ type: UserRefDto }) createdBy: UserRefDto
  @ApiProperty({ format: 'date-time' }) createdAt: string
  @ApiProperty({ type: [FindingEventDto] }) events: FindingEventDto[]
  @ApiPropertyOptional({ enum: RESULTS, nullable: true, description: '전이 응답: 자동 통과 반영' })
  reviewResult?: (typeof RESULTS)[number] | null
}
