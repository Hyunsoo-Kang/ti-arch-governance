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
  ValidateNested,
} from 'class-validator'
import { PROJECT_FILTER, PROJECT_KEY } from '../../../../shared/http/project-key.js'
import { ARCHITECT_AREAS, DIVISION_CODES } from '../../../../shared/authz/index.js'
import { LinkDto, UserRefDto } from '../../../artifacts/index.js'
import { ReviewRequestDto } from '../../../reviews/index.js'
import { ProjectRefDto, TagDto, TaxonomyTermDto } from '../../../taxonomy/index.js'

const SCOPE_DIVISIONS = DIVISION_CODES.filter((c) => c !== 'COMMON')
const STATUSES = ['draft', 'in_review', 'approved', 'rejected', 'waived', 'superseded', 'deprecated'] as const
const LIST_STATUSES = [...STATUSES, 'proposal'] as const
const DISPLAY_STATUSES = [...STATUSES, 'proposal', 'superseded_by'] as const
const PROBLEM_TYPES = [
  'incomplete',
  'invalid-supersede',
  'baseline-conflict',
  'no-grounds',
  'no-technologies',
] as const
const toBool = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value

export class AdrScopeDto {
  @ApiProperty({ enum: ['common', 'divisions'] })
  @IsIn(['common', 'divisions'])
  kind: 'common' | 'divisions'

  @ApiPropertyOptional({ enum: SCOPE_DIVISIONS, isArray: true, description: 'kind=divisions일 때 1개 이상' })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsIn(SCOPE_DIVISIONS, { each: true })
  codes?: string[]
}

export class CreateAdrDto {
  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MaxLength(120)
  title: string

  @ApiProperty({
    enum: ARCHITECT_AREAS,
    enumName: 'ArchitectArea',
    description: '주 아키텍처 영역(검토 자격)',
  })
  @IsIn(ARCHITECT_AREAS)
  area: (typeof ARCHITECT_AREAS)[number]

  @ApiProperty({ type: AdrScopeDto })
  @ValidateNested()
  @Type(() => AdrScopeDto)
  scope: AdrScopeDto

  @ApiPropertyOptional({ description: '007 프로젝트 `{부문}/{코드}`' })
  @IsOptional()
  @Matches(PROJECT_KEY)
  projectCode?: string
}

export class OptionInputDto {
  @ApiPropertyOptional({ minimum: 1, description: '기존 대안 번호. 새 대안은 생략' })
  @IsOptional()
  @IsInt()
  @Min(1)
  no?: number

  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MaxLength(120)
  name: string

  @ApiPropertyOptional({ maxLength: 5000 })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string

  @ApiPropertyOptional({ type: [String], maxItems: 20 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  pros?: string[]

  @ApiPropertyOptional({ type: [String], maxItems: 20 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  cons?: string[]
}

export class DecisionInputDto {
  @ApiProperty({ example: 'no:2', description: '기존 대안 "no:{번호}", 새 대안 "index:{배열 위치}"' })
  @Matches(/^(no|index):\d+$/)
  optionKey: string

  @ApiProperty({ maxLength: 10000 })
  @IsString()
  @MaxLength(10000)
  rationale: string
}

export class ConsequencesDto {
  @ApiProperty({ type: [String], maxItems: 20 })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  positive: string[]

  @ApiProperty({ type: [String], maxItems: 20 })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  negative: string[]

  @ApiProperty({ type: [String], maxItems: 20 })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  risks: string[]
}

export class EditAdrDraftDto {
  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MaxLength(120)
  title: string

  @ApiProperty({ type: AdrScopeDto })
  @ValidateNested()
  @Type(() => AdrScopeDto)
  scope: AdrScopeDto

  @ApiProperty({ maxLength: 10000 })
  @IsString()
  @MaxLength(10000)
  context: string

  @ApiProperty({ type: [String], maxItems: 20 })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  drivers: string[]

  @ApiProperty({ type: [OptionInputDto], maxItems: 10 })
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => OptionInputDto)
  options: OptionInputDto[]

  @ApiProperty({ type: DecisionInputDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => DecisionInputDto)
  decision: DecisionInputDto | null

  @ApiProperty({ type: ConsequencesDto })
  @ValidateNested()
  @Type(() => ConsequencesDto)
  consequences: ConsequencesDto

  @ApiProperty({ type: [String], maxItems: 30 })
  @IsArray()
  @ArrayMaxSize(30)
  @IsUUID('all', { each: true })
  technologyIds: string[]

  @ApiProperty({ type: [String], maxItems: 10 })
  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID('all', { each: true })
  systemIds: string[]

  @ApiProperty({ type: [String], maxItems: 30, description: '"PRN-TA-0002@v1" 또는 "BSL-TA-0003@v2 #7"' })
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  grounds: string[]

  @ApiProperty({ type: [String], maxItems: 5, description: '대체할 ADR 코드' })
  @IsArray()
  @ArrayMaxSize(5)
  @Matches(/^ADR-\d{4,}$/, { each: true })
  supersedes: string[]
}

export class AdrRequestReviewDto {
  @ApiProperty({ type: [String], minItems: 1 })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('all', { each: true })
  reviewerIds: string[]

  @ApiPropertyOptional({ maxLength: 2000, description: '기준선 어긋남이 있으면 필수(10자 이상)' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  exceptionReason?: string
}

export class ReturnProposalDto {
  @ApiProperty({ minLength: 10, maxLength: 2000 })
  @IsString()
  @MaxLength(2000)
  reason: string
}

export class AdrClearNeedsReviewDto {
  @ApiProperty({ minLength: 10, maxLength: 2000 })
  @IsString()
  @MaxLength(2000)
  reason: string
}

export class AdrDeprecationDto {
  @ApiProperty({ minLength: 10, maxLength: 2000 })
  @IsString()
  @MaxLength(2000)
  reason: string

  @ApiPropertyOptional({ pattern: '^ADR-[0-9]{4,}$', description: '대체 ADR' })
  @IsOptional()
  @Matches(/^ADR-\d{4,}$/)
  replacementCode?: string

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  reviewerIds?: string[]
}

export class AdrExportDto {
  @ApiProperty({ pattern: '^ADR-[0-9]{4,}$' })
  @Matches(/^ADR-\d{4,}$/)
  code: string

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  versionNo: number
}

export class AdrCandidatesQueryDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string

  @ApiPropertyOptional({ enum: ['principle', 'baseline'] })
  @IsOptional()
  @IsIn(['principle', 'baseline'])
  kind?: 'principle' | 'baseline'
}

export class ListAdrsQueryDto {
  @ApiPropertyOptional({ enum: LIST_STATUSES })
  @IsOptional()
  @IsIn(LIST_STATUSES)
  status?: (typeof LIST_STATUSES)[number]

  @ApiPropertyOptional({ enum: SCOPE_DIVISIONS, description: '이 부문이 범위에 든 ADR과 전사 공통' })
  @IsOptional()
  @IsIn(SCOPE_DIVISIONS)
  division?: (typeof SCOPE_DIVISIONS)[number]

  @ApiPropertyOptional({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' })
  @IsOptional()
  @IsIn(ARCHITECT_AREAS)
  area?: (typeof ARCHITECT_AREAS)[number]

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  systemId?: string

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  technologyId?: string

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  termId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  tag?: string

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string

  @ApiPropertyOptional({ description: '대체·폐기 포함' })
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  includeRetired?: boolean

  @ApiPropertyOptional({ description: '007 프로젝트 `{부문}/{코드}` 또는 none' })
  @IsOptional()
  @Matches(PROJECT_FILTER)
  project?: string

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

// ---------- 응답 ----------

export class AdrScopeViewDto {
  @ApiProperty({ enum: ['common', 'divisions'] }) kind: string
  @ApiPropertyOptional({ type: [String] }) codes?: string[]
}

export class AdrRefDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
}

export class AdrOptionDto {
  @ApiProperty() no: number
  @ApiProperty() name: string
  @ApiProperty() description: string
  @ApiProperty({ type: [String] }) pros: string[]
  @ApiProperty({ type: [String] }) cons: string[]
}

export class AdrDecisionDto {
  @ApiProperty() optionNo: number
  @ApiProperty() optionName: string
  @ApiProperty() rationale: string
}

export class AdrConsequencesDto {
  @ApiProperty({ type: [String] }) positive: string[]
  @ApiProperty({ type: [String] }) negative: string[]
  @ApiProperty({ type: [String] }) risks: string[]
}

export class AdrGroundDto {
  @ApiProperty({ example: 'BSL-TA-0003@v2 #7' }) citation: string
  @ApiProperty({ enum: ['principle', 'baseline-item'] }) kind: string
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty({ type: Number, nullable: true }) itemNo: number | null
  @ApiProperty() name: string
  @ApiProperty({ type: String, nullable: true }) technology: string | null
  @ApiProperty({ type: String, nullable: true }) level: string | null
  @ApiProperty({ enum: ['current', 'superseded', 'deprecated'] }) state: string
  @ApiProperty({ type: Number, nullable: true }) latestVersionNo: number | null
}

export class AdrSupersedeDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() title: string
  @ApiProperty() status: string
}

export class AdrCodeTitleDto {
  @ApiProperty() code: string
  @ApiProperty() title: string
}

export class AdrExceptionConflictDto {
  @ApiProperty() citation: string
  @ApiProperty() technology: string
  @ApiProperty() level: string
  @ApiProperty() division: string
}

export class AdrExceptionDto {
  @ApiProperty() reason: string
  @ApiProperty({ type: [AdrExceptionConflictDto] }) conflicts: AdrExceptionConflictDto[]
}

export class AdrConflictDto {
  @ApiProperty({ type: AdrRefDto }) technology: AdrRefDto
  @ApiProperty({ example: 'BSL-TA-0003@v2 #7' }) citation: string
  @ApiProperty({ enum: ['prohibited', 'sunset'] }) level: string
  @ApiProperty() versionLabel: string
  @ApiProperty({ enum: DIVISION_CODES, enumName: 'DivisionCode' }) division: string
  @ApiProperty({ example: 'TA · 금융 아키텍트' }) requirement: string
}

export class AdrProblemDto {
  @ApiProperty({ enum: PROBLEM_TYPES }) type: string
  @ApiProperty() message: string
  @ApiProperty({ description: 'false면 경고' }) blocking: boolean
}

export class AdrPermissionsDto {
  @ApiProperty() edit: boolean
  @ApiProperty() requestReview: boolean
  @ApiProperty() takeover: boolean
  @ApiProperty() returnProposal: boolean
  @ApiProperty() manageReview: boolean
  @ApiProperty() decide: boolean
  @ApiProperty() revise: boolean
  @ApiProperty() supersede: boolean
  @ApiProperty() deprecate: boolean
  @ApiProperty() comment: boolean
  @ApiProperty() metadata: boolean
  @ApiProperty() export: boolean
  @ApiProperty() clearNeedsReview: boolean
}

export class AdrVersionDto {
  @ApiProperty({ example: 'ADR-0046' }) code: string
  @ApiProperty() versionNo: number
  @ApiProperty({ example: 'ADR-0046@v2' }) citation: string
  @ApiProperty({ enum: STATUSES, enumName: 'VersionStatus' }) status: string
  @ApiProperty({ enum: DISPLAY_STATUSES }) displayStatus: string
  @ApiProperty({ description: '아키텍트가 넘겨받기 전의 제안' }) proposal: boolean
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' }) area: string
  @ApiProperty() title: string
  @ApiProperty({ type: AdrScopeViewDto }) scope: AdrScopeViewDto
  @ApiProperty() context: string
  @ApiProperty({ type: [String] }) drivers: string[]
  @ApiProperty({ type: [AdrOptionDto] }) options: AdrOptionDto[]
  @ApiProperty({ type: AdrDecisionDto, nullable: true }) decision: AdrDecisionDto | null
  @ApiProperty({ type: AdrConsequencesDto }) consequences: AdrConsequencesDto
  @ApiProperty({ type: [AdrRefDto] }) technologies: AdrRefDto[]
  @ApiProperty({ type: [AdrRefDto] }) systems: AdrRefDto[]
  @ApiProperty({ type: [AdrGroundDto] }) grounds: AdrGroundDto[]
  @ApiProperty({ type: [AdrSupersedeDto] }) supersedes: AdrSupersedeDto[]
  @ApiProperty({ type: AdrCodeTitleDto, nullable: true }) supersededBy: AdrCodeTitleDto | null
  @ApiProperty({ type: AdrExceptionDto, nullable: true }) exception: AdrExceptionDto | null
  @ApiProperty({ type: [AdrConflictDto], description: '작성 중·반려일 때 현재 기준선 대비 어긋남' })
  conformance: AdrConflictDto[]
  @ApiProperty({ type: [AdrProblemDto] }) problems: AdrProblemDto[]
  @ApiProperty() needsReview: boolean
  @ApiProperty({ type: [String] }) needsReviewCauses: string[]
  @ApiProperty({ type: Number, nullable: true }) latestApprovedVersionNo: number | null
  @ApiProperty({ type: UserRefDto }) owner: UserRefDto
  @ApiProperty({ type: UserRefDto }) author: UserRefDto
  @ApiProperty({ type: [UserRefDto] }) editors: UserRefDto[]
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) approvedAt: string | null
  @ApiProperty({ format: 'date-time' }) createdAt: string
  @ApiProperty({ type: ReviewRequestDto, nullable: true }) reviewRequest: ReviewRequestDto | null
  @ApiProperty() unresolvedComments: number
  @ApiProperty() etag: string
  @ApiProperty({ type: AdrPermissionsDto }) permissions: AdrPermissionsDto
}

export class CreatedAdrDto {
  @ApiProperty({ example: 'ADR-0046' }) code: string
  @ApiProperty() proposal: boolean
}

export class AdrHistoryDto {
  @ApiProperty() versionNo: number
  @ApiProperty({ enum: STATUSES, enumName: 'VersionStatus' }) status: string
  @ApiProperty({ type: UserRefDto }) author: UserRefDto
  @ApiProperty({ type: [UserRefDto] }) approvedBy: UserRefDto[]
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) approvedAt: string | null
  @ApiProperty({ type: [String] }) rejectionReasons: string[]
  @ApiProperty({ format: 'date-time' }) createdAt: string
}

export class AdrDetailDto {
  @ApiProperty() code: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' }) area: string
  @ApiProperty({ type: UserRefDto }) owner: UserRefDto
  @ApiProperty({ type: ProjectRefDto, nullable: true }) project: ProjectRefDto | null
  @ApiProperty({ enum: ['active', 'deprecated'] }) lifecycle: string
  @ApiProperty({ type: String, nullable: true, description: '이 ADR을 대체한 ADR' }) supersededBy:
    string | null
  @ApiProperty({ type: [AdrCodeTitleDto], description: '이 ADR이 대체한 ADR' })
  supersededByOthers: AdrCodeTitleDto[]
  @ApiProperty({ type: AdrVersionDto }) current: AdrVersionDto
  @ApiProperty({ type: Number, nullable: true }) openDraftVersionNo: number | null
  @ApiProperty({ type: [AdrHistoryDto] }) versions: AdrHistoryDto[]
  @ApiProperty({ type: [LinkDto] }) referencedBy: LinkDto[]
  @ApiProperty({ type: [TaxonomyTermDto] }) terms: TaxonomyTermDto[]
  @ApiProperty({ type: [TagDto] }) tags: TagDto[]
  @ApiProperty() etag: string
}

export class AdrSummaryDto {
  @ApiProperty() code: string
  @ApiProperty() title: string
  @ApiProperty({ enum: DISPLAY_STATUSES }) status: string
  @ApiProperty({ type: String, nullable: true }) supersededBy: string | null
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' }) architectArea: string
  @ApiProperty({ type: AdrScopeViewDto }) scope: AdrScopeViewDto
  @ApiProperty({ type: String, nullable: true, description: '결정 대안 이름' }) decision: string | null
  @ApiProperty({ type: [AdrRefDto] }) systems: AdrRefDto[]
  @ApiProperty({ type: [AdrRefDto] }) technologies: AdrRefDto[]
  @ApiProperty() needsReview: boolean
  @ApiProperty() hasException: boolean
  @ApiProperty({ type: ProjectRefDto, nullable: true }) project: ProjectRefDto | null
  @ApiProperty({ format: 'date-time' }) updatedAt: string
}

export class AdrPageDto {
  @ApiProperty({ type: [AdrSummaryDto] }) items: AdrSummaryDto[]
  @ApiProperty() total: number
  @ApiProperty() page: number
  @ApiProperty() limit: number
}

export class CitableItemDto {
  @ApiProperty({ example: 'BSL-TA-0003@v2 #7' }) citation: string
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() itemNo: number
  @ApiProperty({ type: AdrRefDto }) technology: AdrRefDto
  @ApiProperty() level: string
  @ApiProperty() versionLabel: string
}

export class GroundCandidateDto {
  @ApiProperty() citation: string
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() name: string
  @ApiProperty({ enum: ['principle', 'baseline'] }) kind: string
  @ApiProperty({ type: [CitableItemDto] }) items: CitableItemDto[]
}

export class SupersedeCandidateDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() title: string
  @ApiProperty() citation: string
}

export class AdrExportResultDto {
  @ApiProperty() exportId: string
  @ApiProperty({ format: 'date-time' }) exportedAt: string
  @ApiProperty({ type: UserRefDto }) exporter: UserRefDto
}

/** 여러 기술의 결정 건수 조회(쉼표로 구분한 기술 ID, 최대 100개) */
export class TechnologyDecisionCountsQueryDto {
  @ApiProperty({ type: String, description: '쉼표로 구분한 기술 ID(최대 100개)' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string'
      ? value
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean)
      : value,
  )
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID('all', { each: true })
  ids: string[]
}

export class AdrGraphNodeDto {
  @ApiProperty({ description: '산출물 코드 또는 기준선 항목 인용' }) id: string
  @ApiProperty({ enum: ['adr', 'principle', 'baseline-item'] }) kind: 'adr' | 'principle' | 'baseline-item'
  @ApiProperty({ type: String, nullable: true, description: '볼 권한이 없으면 null' }) title: string | null
  @ApiProperty({ type: String, nullable: true }) status: string | null
  @ApiProperty() accessible: boolean
  @ApiProperty() focus: boolean
}

export class AdrGraphEdgeDto {
  @ApiProperty() from: string
  @ApiProperty() to: string
  @ApiProperty({ enum: ['supersedes', 'grounds', 'shares-technology'] })
  kind: 'supersedes' | 'grounds' | 'shares-technology'
}

export class AdrGraphDto {
  @ApiProperty({ type: [AdrGraphNodeDto] }) nodes: AdrGraphNodeDto[]
  @ApiProperty({ type: [AdrGraphEdgeDto] }) edges: AdrGraphEdgeDto[]
}

export class AdrTimelineEventDto {
  @ApiProperty({ format: 'date-time' }) at: string
  @ApiProperty({ enum: ['approved', 'superseded', 'deprecated'] }) kind:
    'approved' | 'superseded' | 'deprecated'
  @ApiProperty() code: string
  @ApiProperty() title: string
  @ApiProperty({ type: Number, nullable: true, description: '승인 사건의 버전' }) versionNo: number | null
  @ApiProperty({ type: String, nullable: true, description: '대체한 ADR 코드' }) by: string | null
}

/** 타임라인 대상: 시스템 또는 기술 하나 */
export class AdrTimelineQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  systemId?: string

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  technologyId?: string
}
