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
import { ARCHITECT_AREAS, DIVISION_CODES } from '../../../../shared/authz/index.js'
import { LinkDto, UserRefDto } from '../../../artifacts/index.js'
import { ReviewRequestDto } from '../../../reviews/index.js'
import { TagDto, TaxonomyTermDto, TechnologyRelationDto } from '../../../taxonomy/index.js'
import { LEVELS } from '../../domain/baseline-body.js'

const SCOPE_DIVISIONS = DIVISION_CODES.filter((c) => c !== 'COMMON')
const STATUSES = ['draft', 'in_review', 'approved', 'rejected', 'waived', 'superseded', 'deprecated'] as const
const PROBLEM_TYPES = [
  'relation-conflict',
  'incomplete',
  'grounds-scope',
  'item-overlap',
  'sunset-date',
  'override-overlap',
  'missing-replacement',
] as const

export class BaselineScopeDto {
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

export class CreateBaselineDto {
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' })
  @IsIn(ARCHITECT_AREAS)
  area: (typeof ARCHITECT_AREAS)[number]

  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MaxLength(120)
  name: string

  @ApiProperty({ type: BaselineScopeDto })
  @ValidateNested()
  @Type(() => BaselineScopeDto)
  scope: BaselineScopeDto

  @ApiPropertyOptional({ maxLength: 10_000, description: '마크다운' })
  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  overview?: string
}

export class SpecInputDto {
  @ApiProperty({ type: String, nullable: true, description: '스펙 틀 칸 키. null = 자유 칸' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  key: string | null

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 40,
    description: '자유 칸 이름(틀 칸이면 무시)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  label?: string | null

  @ApiProperty({ maxLength: 200, description: '빈 값은 저장하지 않는다' })
  @IsString()
  @MaxLength(200)
  value: string
}

export class ItemInputDto {
  @ApiPropertyOptional({ minimum: 1, description: '기존 항목 번호. 새 항목은 생략(서버 발급)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  no?: number

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  technologyId: string

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  categoryId: string

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 20, example: '17' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  minVersion?: string | null

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  maxVersion?: string | null

  @ApiProperty({ enum: LEVELS, enumName: 'BaselineLevel' })
  @IsIn(LEVELS)
  level: (typeof LEVELS)[number]

  @ApiPropertyOptional({ type: String, nullable: true, format: 'date', description: 'level=sunset일 때만' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  sunsetOn?: string | null

  @ApiPropertyOptional({ maxLength: 2000, description: '마크다운' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string

  @ApiPropertyOptional({ type: Number, nullable: true, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  replacementNo?: number | null

  @ApiPropertyOptional({ type: [SpecInputDto], maxItems: 20, description: '스펙 값(FR-033)' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => SpecInputDto)
  specs?: SpecInputDto[]
}

export class EditBaselineDraftDto {
  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MaxLength(120)
  name: string

  @ApiProperty({ type: BaselineScopeDto })
  @ValidateNested()
  @Type(() => BaselineScopeDto)
  scope: BaselineScopeDto

  @ApiProperty({ maxLength: 10_000 })
  @IsString()
  @MaxLength(10_000)
  overview: string

  @ApiProperty({ type: [ItemInputDto], maxItems: 200 })
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => ItemInputDto)
  items: ItemInputDto[]

  @ApiProperty({ type: [String], maxItems: 20, example: ['PRN-TA-0001@v1'] })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  grounds: string[]

  @ApiPropertyOptional({ type: String, nullable: true, example: 'BSL-TA-0001@v3' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  base?: string | null
}

export class ScopeViewDto {
  @ApiProperty({ enum: ['common', 'divisions'] }) kind: string
  @ApiPropertyOptional({ type: [String] }) codes?: string[]
}

export class TechnologyBriefDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty({ type: [String] }) aliases: string[]
  @ApiProperty({ type: [TechnologyRelationDto], description: '기술 간 관계(FR-034)' })
  relations: TechnologyRelationDto[]
}

export class CategoryParentDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() code: string
  @ApiProperty() label: string
}

/** 항목의 소분류와 대분류(FR-031) */
export class ItemCategoryDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() scheme: string
  @ApiProperty() code: string
  @ApiProperty() label: string
  @ApiProperty() active: boolean
  @ApiProperty({ type: CategoryParentDto, nullable: true }) parent: CategoryParentDto | null
}

/** 항목 스펙 값(FR-033) */
export class SpecDto {
  @ApiProperty({ type: String, nullable: true, description: '틀 칸 키. null = 자유 칸' }) key: string | null
  @ApiProperty() label: string
  @ApiProperty({ enum: ['text', 'number', 'select', 'boolean', 'date'], enumName: 'SpecType' }) type: string
  @ApiProperty({ type: String, nullable: true }) unit: string | null
  @ApiProperty({ enum: ['min', 'max'], enumName: 'SpecBound', nullable: true }) bound: string | null
  @ApiProperty() value: string
  @ApiProperty({ example: 'vCPU ≥ 4' }) display: string
}

export class ItemOverrideDto {
  @ApiProperty() citation: string
  @ApiProperty({ enum: LEVELS, enumName: 'BaselineLevel' }) level: string
  @ApiProperty() versionLabel: string
}

export class ItemDto {
  @ApiProperty() no: number
  @ApiProperty({ type: TechnologyBriefDto }) technology: TechnologyBriefDto
  @ApiProperty({ type: ItemCategoryDto }) category: ItemCategoryDto
  @ApiProperty({ type: [SpecDto] }) specs: SpecDto[]
  @ApiProperty({ type: String, nullable: true }) minVersion: string | null
  @ApiProperty({ type: String, nullable: true }) maxVersion: string | null
  @ApiProperty({ example: '17 이상' }) versionLabel: string
  @ApiProperty({ enum: LEVELS, enumName: 'BaselineLevel' }) level: string
  @ApiProperty({ type: String, nullable: true, format: 'date' }) sunsetOn: string | null
  @ApiProperty() sunsetPassed: boolean
  @ApiProperty() description: string
  @ApiProperty({ type: Number, nullable: true }) replacementNo: number | null
  @ApiProperty({ example: 'BSL-TA-0003@v2 #7 PostgreSQL' }) citation: string
  @ApiProperty({ enum: ['own', 'inherited', 'overridden', 'added'] }) origin: string
  @ApiProperty({ type: ItemOverrideDto, nullable: true }) overrides: ItemOverrideDto | null
  @ApiProperty({ description: '해결 안 된 항목 댓글 수' }) commentCount: number
}

export class ReferenceDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() name: string
  @ApiProperty() citation: string
  @ApiProperty({ type: Number, nullable: true }) latestVersionNo: number | null
  @ApiProperty({ enum: ['current', 'superseded', 'deprecated'] }) state: string
}

export class ReadinessProblemDto {
  @ApiProperty({ enum: PROBLEM_TYPES }) type: string
  @ApiProperty() message: string
  @ApiProperty({ type: [Number] }) itemNos: number[]
  @ApiProperty({ description: 'false면 경고' }) blocking: boolean
}

export class BaselinePermissionsDto {
  @ApiProperty() edit: boolean
  @ApiProperty() requestReview: boolean
  @ApiProperty() manageReview: boolean
  @ApiProperty() decide: boolean
  @ApiProperty() revise: boolean
  @ApiProperty() deprecate: boolean
  @ApiProperty() comment: boolean
  @ApiProperty() metadata: boolean
  @ApiProperty() export: boolean
  @ApiProperty() clearNeedsReview: boolean
}

export class BaselineVersionDto {
  @ApiProperty({ example: 'BSL-TA-0003' }) code: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' }) area: string
  @ApiProperty() versionNo: number
  @ApiProperty({ example: 'BSL-TA-0003@v2' }) citation: string
  @ApiProperty({ enum: STATUSES, enumName: 'VersionStatus' }) status: string
  @ApiProperty() name: string
  @ApiProperty() overview: string
  @ApiProperty({ type: ScopeViewDto }) scope: ScopeViewDto
  @ApiProperty({ type: [ItemDto], description: '유효 항목(기반이 있으면 상속 포함)' }) items: ItemDto[]
  @ApiProperty({ type: [ReferenceDto] }) grounds: ReferenceDto[]
  @ApiProperty({ type: ReferenceDto, nullable: true }) base: ReferenceDto | null
  @ApiProperty({ type: [ReadinessProblemDto], description: '작성 중·반려일 때 검토 요청 사전 검사' })
  problems: ReadinessProblemDto[]
  @ApiProperty() needsReview: boolean
  @ApiProperty({ type: [String] }) needsReviewCauses: string[]
  @ApiProperty({ type: Number, nullable: true }) latestApprovedVersionNo: number | null
  @ApiProperty({ type: UserRefDto }) author: UserRefDto
  @ApiProperty({ type: [UserRefDto] }) editors: UserRefDto[]
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) approvedAt: string | null
  @ApiProperty({ format: 'date-time' }) createdAt: string
  @ApiProperty({ type: ReviewRequestDto, nullable: true }) reviewRequest: ReviewRequestDto | null
  @ApiProperty() unresolvedComments: number
  @ApiProperty() etag: string
  @ApiProperty({ type: BaselinePermissionsDto }) permissions: BaselinePermissionsDto
}

export class CreatedBaselineDto {
  @ApiProperty({ example: 'BSL-TA-0003' }) code: string
}

export class CandidatesQueryDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string
}

export class ReferenceCandidateDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() name: string
  @ApiProperty() citation: string
  @ApiProperty({ type: ScopeViewDto }) scope: ScopeViewDto
}

export class BaselineDeprecationDto {
  @ApiProperty({ minLength: 10, maxLength: 2000 })
  @IsString()
  @MaxLength(2000)
  reason: string

  @ApiPropertyOptional({ example: 'BSL-TA-0004', description: '대체 기준선(승인된 BSL)' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  replacementCode?: string

  @ApiPropertyOptional({ type: [String], format: 'uuid', maxItems: 10, description: '승인본이 있으면 필수' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID('all', { each: true })
  reviewerIds?: string[]
}

export class ClearNeedsReviewDto {
  @ApiProperty({ minLength: 10, maxLength: 2000 })
  @IsString()
  @MaxLength(2000)
  reason: string
}

const toArray = ({ value }: { value: unknown }) =>
  value === undefined ? undefined : Array.isArray(value) ? (value as unknown[]) : [value]

export class ListBaselinesQueryDto {
  @ApiPropertyOptional({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' })
  @IsOptional()
  @IsIn(ARCHITECT_AREAS)
  area?: (typeof ARCHITECT_AREAS)[number]

  @ApiPropertyOptional({ enum: STATUSES, enumName: 'VersionStatus' })
  @IsOptional()
  @IsIn(STATUSES)
  status?: (typeof STATUSES)[number]

  @ApiPropertyOptional({ enum: SCOPE_DIVISIONS, description: '이 부문이 범위에 든 기준선과 전사 공통' })
  @IsOptional()
  @IsIn(SCOPE_DIVISIONS)
  division?: (typeof SCOPE_DIVISIONS)[number]

  @ApiPropertyOptional({ type: [String], format: 'uuid', description: '기준선 분류 또는 항목 카테고리' })
  @IsOptional()
  @Transform(toArray)
  @IsArray()
  @IsUUID('all', { each: true })
  termId?: string[]

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @Transform(toArray)
  @IsArray()
  @IsString({ each: true })
  tag?: string[]

  @ApiPropertyOptional({ maxLength: 100, description: 'ID·이름·개요·항목 기술 이름(별칭 포함)' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  includeDeprecated?: boolean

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

export class BaselineSummaryDto {
  @ApiProperty() code: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' }) area: string
  @ApiProperty() name: string
  @ApiProperty({ enum: STATUSES, enumName: 'VersionStatus' }) status: string
  @ApiProperty() versionNo: number
  @ApiProperty() hasOpenDraft: boolean
  @ApiProperty({ type: ScopeViewDto }) scope: ScopeViewDto
  @ApiProperty() itemCount: number
  @ApiProperty() needsReview: boolean
  @ApiProperty({ type: [TaxonomyTermDto] }) terms: TaxonomyTermDto[]
  @ApiProperty({ type: [TagDto] }) tags: TagDto[]
  @ApiProperty({ format: 'date-time' }) updatedAt: string
}

export class BaselinePageDto {
  @ApiProperty({ type: [BaselineSummaryDto] }) items: BaselineSummaryDto[]
  @ApiProperty() total: number
  @ApiProperty() page: number
  @ApiProperty() limit: number
}

export class BaselineHistoryDto {
  @ApiProperty() versionNo: number
  @ApiProperty({ enum: STATUSES, enumName: 'VersionStatus' }) status: string
  @ApiProperty({ type: UserRefDto }) author: UserRefDto
  @ApiProperty({ type: [UserRefDto] }) approvedBy: UserRefDto[]
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) approvedAt: string | null
  @ApiProperty({ type: [String] }) rejectionReasons: string[]
  @ApiProperty({ format: 'date-time' }) createdAt: string
}

export class BaselineDetailDto {
  @ApiProperty() code: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' }) area: string
  @ApiProperty({ type: UserRefDto }) owner: UserRefDto
  @ApiProperty({ enum: ['active', 'deprecated'] }) lifecycle: string
  @ApiProperty({ type: String, nullable: true }) replacedBy: string | null
  @ApiProperty({ type: BaselineVersionDto }) current: BaselineVersionDto
  @ApiProperty({ type: Number, nullable: true }) openDraftVersionNo: number | null
  @ApiProperty({ type: [BaselineHistoryDto] }) versions: BaselineHistoryDto[]
  @ApiProperty({ type: [LinkDto], description: '이 기준선을 참조하는 산출물(볼 수 있는 것만)' })
  referencedBy: LinkDto[]
  @ApiProperty({ type: [TaxonomyTermDto] }) terms: TaxonomyTermDto[]
  @ApiProperty({ type: [TagDto] }) tags: TagDto[]
  @ApiProperty({ description: '메타데이터 락(PATCH /artifacts/{code}/metadata)' }) etag: string
}

export class RadarQueryDto {
  @ApiPropertyOptional({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' })
  @IsOptional()
  @IsIn(ARCHITECT_AREAS)
  area?: (typeof ARCHITECT_AREAS)[number]

  @ApiPropertyOptional({ enum: SCOPE_DIVISIONS, description: '고르면 전사 공통 + 그 부문, 부문 재정의 적용' })
  @IsOptional()
  @IsIn(SCOPE_DIVISIONS)
  division?: (typeof SCOPE_DIVISIONS)[number]
}

export class RadarSourceDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() itemNo: number
  @ApiProperty() name: string
  @ApiProperty({ type: [String] }) scope: string[]
  @ApiProperty() needsReview: boolean
}

export class RadarOverrideDto {
  @ApiProperty({ enum: LEVELS, enumName: 'BaselineLevel' }) level: string
  @ApiProperty() citation: string
}

export class RadarEntryDto {
  @ApiProperty({ type: TechnologyBriefDto }) technology: TechnologyBriefDto
  @ApiProperty({ enum: LEVELS, enumName: 'BaselineLevel' }) level: string
  @ApiProperty() versionLabel: string
  @ApiProperty({ type: String, nullable: true, format: 'date' }) sunsetOn: string | null
  @ApiProperty() sunsetPassed: boolean
  @ApiProperty({ type: [SpecDto] }) specs: SpecDto[]
  @ApiProperty({ type: RadarSourceDto }) source: RadarSourceDto
  @ApiProperty({ type: RadarOverrideDto, nullable: true, description: '부문 재정의면 기반 값' })
  overrides: RadarOverrideDto | null
  @ApiProperty({ description: '상속 관계 없는 기준선끼리 다른 수준' }) conflict: boolean
  @ApiProperty({ type: [String] }) conflictWith: string[]
}

export class RadarCellsDto {
  @ApiProperty({ type: [RadarEntryDto] }) standard: RadarEntryDto[]
  @ApiProperty({ type: [RadarEntryDto] }) allowed: RadarEntryDto[]
  @ApiProperty({ type: [RadarEntryDto] }) assess: RadarEntryDto[]
  @ApiProperty({ type: [RadarEntryDto] }) sunset: RadarEntryDto[]
  @ApiProperty({ type: [RadarEntryDto] }) prohibited: RadarEntryDto[]
}

export class RadarCategoryDto {
  @ApiProperty({ type: ItemCategoryDto, description: '소분류(대분류는 parent)' }) category: ItemCategoryDto
  @ApiProperty({ type: RadarCellsDto }) cells: RadarCellsDto
}

export class RadarDto {
  @ApiProperty({ type: [RadarCategoryDto] }) categories: RadarCategoryDto[]
}

export class BaselineExportDto {
  @ApiProperty({ enum: ['radar', 'baseline'] })
  @IsIn(['radar', 'baseline'])
  kind: 'radar' | 'baseline'

  @ApiPropertyOptional({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' })
  @IsOptional()
  @IsIn(ARCHITECT_AREAS)
  area?: (typeof ARCHITECT_AREAS)[number]

  @ApiPropertyOptional({ enum: SCOPE_DIVISIONS })
  @IsOptional()
  @IsIn(SCOPE_DIVISIONS)
  division?: (typeof SCOPE_DIVISIONS)[number]

  @ApiPropertyOptional({ description: 'kind=baseline일 때' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  baselineCode?: string

  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  versionNo?: number
}

export class BaselineExportResultDto {
  @ApiProperty() exportId: string
  @ApiProperty({ format: 'date-time' }) exportedAt: string
  @ApiProperty({ type: UserRefDto }) exporter: UserRefDto
}
