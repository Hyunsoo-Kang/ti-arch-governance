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
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator'
import { ARCHITECT_AREAS, DIVISION_CODES } from '../../../../shared/authz/index.js'
import { LinkDto, UserRefDto } from '../../../artifacts/index.js'
import { TagDto, TaxonomyTermDto } from '../../../taxonomy/index.js'

const SCOPE_DIVISIONS = DIVISION_CODES.filter((c) => c !== 'COMMON')
const STATUSES = ['draft', 'in_review', 'approved', 'rejected', 'waived', 'superseded', 'deprecated'] as const
const FIELD_MAX = 10_000

export class PrincipleScopeDto {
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

class PrincipleFieldsDto {
  @ApiPropertyOptional({ maxLength: FIELD_MAX, description: '마크다운' })
  @IsOptional()
  @IsString()
  @MaxLength(FIELD_MAX)
  statement?: string

  @ApiPropertyOptional({ maxLength: FIELD_MAX })
  @IsOptional()
  @IsString()
  @MaxLength(FIELD_MAX)
  rationale?: string

  @ApiPropertyOptional({ maxLength: FIELD_MAX })
  @IsOptional()
  @IsString()
  @MaxLength(FIELD_MAX)
  implications?: string

  @ApiPropertyOptional({ type: [String], maxItems: 20, example: ['PRN-AA-0001@v1'] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  relatedCitations?: string[]
}

export class CreatePrincipleDto extends PrincipleFieldsDto {
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' })
  @IsIn(ARCHITECT_AREAS)
  area: (typeof ARCHITECT_AREAS)[number]

  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MaxLength(120)
  name: string

  @ApiProperty({ type: PrincipleScopeDto })
  @ValidateNested()
  @Type(() => PrincipleScopeDto)
  scope: PrincipleScopeDto

  @ApiPropertyOptional({ type: [String], format: 'uuid', maxItems: 30 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsUUID('all', { each: true })
  termIds?: string[]

  @ApiPropertyOptional({ type: [String], maxItems: 30 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(50, { each: true })
  tags?: string[]
}

export class EditPrincipleDraftDto extends PrincipleFieldsDto {
  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string

  @ApiPropertyOptional({ type: PrincipleScopeDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PrincipleScopeDto)
  scope?: PrincipleScopeDto
}

export class ReviewerDto {
  @ApiProperty({ type: UserRefDto }) user: UserRefDto
  @ApiProperty({ enum: ['pending', 'approved', 'rejected'] }) decision: string
  @ApiProperty({ type: String, nullable: true }) comment: string | null
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) decidedAt: string | null
  @ApiProperty() removed: boolean
  @ApiProperty({ type: [String], description: '이 검토자가 덮는 부문' }) divisionCodes: string[]
}

export class ReviewRequestDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ enum: ['approve', 'deprecate'] }) kind: string
  @ApiProperty({ enum: ['open', 'approved', 'rejected', 'withdrawn'] }) status: string
  @ApiProperty({ type: String, nullable: true }) reason: string | null
  @ApiProperty({ type: String, nullable: true }) replacementCode: string | null
  @ApiProperty({ type: UserRefDto }) requestedBy: UserRefDto
  @ApiProperty({ format: 'date-time' }) requestedAt: string
  @ApiProperty({ type: [ReviewerDto] }) reviewers: ReviewerDto[]
}

export class PrinciplePermissionsDto {
  @ApiProperty() edit: boolean
  @ApiProperty() requestReview: boolean
  @ApiProperty({ description: '검토자 추가·빼기·철회' }) manageReview: boolean
  @ApiProperty() decide: boolean
  @ApiProperty() revise: boolean
  @ApiProperty() deprecate: boolean
  @ApiProperty() comment: boolean
  @ApiProperty({ description: '태그·기술 카테고리 변경' }) metadata: boolean
  @ApiProperty() export: boolean
}

export class PrincipleScopeViewDto {
  @ApiProperty({ enum: ['common', 'divisions'] }) kind: string
  @ApiPropertyOptional({ type: [String] }) codes?: string[]
}

export class PrincipleVersionDto {
  @ApiProperty({ example: 'PRN-TA-0003' }) code: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' }) area: string
  @ApiProperty() versionNo: number
  @ApiProperty({ example: 'PRN-TA-0003@v2' }) citation: string
  @ApiProperty() name: string
  @ApiProperty() statement: string
  @ApiProperty() rationale: string
  @ApiProperty() implications: string
  @ApiProperty({ type: PrincipleScopeViewDto }) scope: PrincipleScopeViewDto
  @ApiProperty({ enum: STATUSES, enumName: 'VersionStatus' }) status: string
  @ApiProperty() needsReview: boolean
  @ApiProperty({ type: Number, nullable: true }) latestApprovedVersionNo: number | null
  @ApiProperty({ type: UserRefDto }) author: UserRefDto
  @ApiProperty({ type: [UserRefDto] }) editors: UserRefDto[]
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) approvedAt: string | null
  @ApiProperty({ format: 'date-time' }) createdAt: string
  @ApiProperty({ type: [LinkDto] }) related: LinkDto[]
  @ApiProperty({ type: ReviewRequestDto, nullable: true }) reviewRequest: ReviewRequestDto | null
  @ApiProperty() unresolvedComments: number
  @ApiProperty() etag: string
  @ApiProperty({ type: PrinciplePermissionsDto }) permissions: PrinciplePermissionsDto
}

export class CreatedPrincipleDto {
  @ApiProperty({ example: 'PRN-TA-0003' }) code: string
}

export class RequestReviewDto {
  @ApiProperty({ type: [String], format: 'uuid', minItems: 1, maxItems: 10 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @IsUUID('all', { each: true })
  reviewerIds: string[]
}

export class AddReviewersDto {
  @ApiProperty({ type: [String], format: 'uuid', minItems: 1, maxItems: 10 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @IsUUID('all', { each: true })
  userIds: string[]
}

export class DecideDto {
  @ApiProperty({ enum: ['approve', 'reject'] })
  @IsIn(['approve', 'reject'])
  decision: 'approve' | 'reject'

  @ApiPropertyOptional({ maxLength: 2000, description: 'reject면 10자 이상 필수' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comment?: string

  @ApiPropertyOptional({ description: '해결 안 된 댓글이 있어도 승인' })
  @IsOptional()
  @IsBoolean()
  acknowledgeUnresolved?: boolean
}

export class CandidateDto {
  @ApiProperty({ format: 'uuid' }) userId: string
  @ApiProperty() name: string
  @ApiProperty({ type: [String] }) divisionCodes: string[]
}

const toArray = ({ value }: { value: unknown }) =>
  value === undefined ? undefined : Array.isArray(value) ? (value as unknown[]) : [value]

export class ListPrinciplesQueryDto {
  @ApiPropertyOptional({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' })
  @IsOptional()
  @IsIn(ARCHITECT_AREAS)
  area?: (typeof ARCHITECT_AREAS)[number]

  @ApiPropertyOptional({ enum: STATUSES, enumName: 'VersionStatus' })
  @IsOptional()
  @IsIn(STATUSES)
  status?: (typeof STATUSES)[number]

  @ApiPropertyOptional({ enum: SCOPE_DIVISIONS, description: '이 부문이 범위에 든 원칙과 전사 공통' })
  @IsOptional()
  @IsIn(SCOPE_DIVISIONS)
  division?: (typeof SCOPE_DIVISIONS)[number]

  @ApiPropertyOptional({ type: [String], format: 'uuid' })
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

  @ApiPropertyOptional({ maxLength: 100 })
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

export class PrincipleSummaryDto {
  @ApiProperty() code: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' }) area: string
  @ApiProperty() name: string
  @ApiProperty({ enum: STATUSES, enumName: 'VersionStatus' }) status: string
  @ApiProperty() versionNo: number
  @ApiProperty() hasOpenDraft: boolean
  @ApiProperty({ type: PrincipleScopeViewDto }) scope: PrincipleScopeViewDto
  @ApiProperty() needsReview: boolean
  @ApiProperty({ type: [TaxonomyTermDto] }) terms: TaxonomyTermDto[]
  @ApiProperty({ type: [TagDto] }) tags: TagDto[]
  @ApiProperty({ format: 'date-time' }) updatedAt: string
}

export class PrinciplePageDto {
  @ApiProperty({ type: [PrincipleSummaryDto] }) items: PrincipleSummaryDto[]
  @ApiProperty() total: number
  @ApiProperty() page: number
  @ApiProperty() limit: number
}

export class PrincipleHistoryDto {
  @ApiProperty() versionNo: number
  @ApiProperty({ enum: STATUSES, enumName: 'VersionStatus' }) status: string
  @ApiProperty({ type: UserRefDto }) author: UserRefDto
  @ApiProperty({ type: [UserRefDto] }) approvedBy: UserRefDto[]
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) approvedAt: string | null
  @ApiProperty({ type: [String] }) rejectionReasons: string[]
  @ApiProperty({ format: 'date-time' }) createdAt: string
}

export class PrincipleDetailDto {
  @ApiProperty() code: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' }) area: string
  @ApiProperty({ type: UserRefDto }) owner: UserRefDto
  @ApiProperty({ enum: ['active', 'deprecated'] }) lifecycle: string
  @ApiProperty({ type: String, nullable: true }) replacedBy: string | null
  @ApiProperty({ type: PrincipleVersionDto }) current: PrincipleVersionDto
  @ApiProperty({ type: Number, nullable: true }) openDraftVersionNo: number | null
  @ApiProperty({ type: [PrincipleHistoryDto] }) versions: PrincipleHistoryDto[]
  @ApiProperty({ type: [LinkDto] }) referencedBy: LinkDto[]
  @ApiProperty({ type: [TaxonomyTermDto] }) terms: TaxonomyTermDto[]
  @ApiProperty({ type: [TagDto] }) tags: TagDto[]
  @ApiProperty({ type: Number, nullable: true }) catalogRank: number | null
  @ApiProperty({ description: '메타데이터 락(PATCH /artifacts/{code}/metadata)' }) etag: string
}

export class DeprecationRequestDto {
  @ApiProperty({ minLength: 10, maxLength: 2000 })
  @IsString()
  @MaxLength(2000)
  reason: string

  @ApiPropertyOptional({ example: 'PRN-TA-0004', description: '대체 원칙(승인된 PRN)' })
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

export class CatalogQueryDto {
  @ApiPropertyOptional({ enum: SCOPE_DIVISIONS, description: '이 부문과 전사 공통 원칙만' })
  @IsOptional()
  @IsIn(SCOPE_DIVISIONS)
  division?: (typeof SCOPE_DIVISIONS)[number]
}

export class CatalogEntryDto {
  @ApiProperty() code: string
  @ApiProperty() citation: string
  @ApiProperty() name: string
  @ApiProperty({ type: PrincipleScopeViewDto }) scope: PrincipleScopeViewDto
  @ApiProperty() statement: string
  @ApiProperty() rationale: string
  @ApiProperty() implications: string
  @ApiProperty({ format: 'date-time' }) approvedAt: string
  @ApiProperty() needsReview: boolean
}

export class CatalogAreaDto {
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' }) area: string
  @ApiProperty({ type: [CatalogEntryDto] }) principles: CatalogEntryDto[]
}

export class CatalogMoveDto {
  @ApiProperty({ example: 'PRN-TA-0003' })
  @IsString()
  @MaxLength(20)
  code: string

  @ApiProperty({ type: String, nullable: true, description: 'null이면 영역 맨 앞' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  after: string | null
}

export class ExportRequestDto {
  @ApiPropertyOptional({ description: '원칙 하나만 반출. 없으면 카탈로그' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  code?: string

  @ApiPropertyOptional({ enum: SCOPE_DIVISIONS })
  @IsOptional()
  @IsIn(SCOPE_DIVISIONS)
  division?: (typeof SCOPE_DIVISIONS)[number]
}

export class ExportResultDto {
  @ApiProperty() exportId: string
  @ApiProperty({ format: 'date-time' }) exportedAt: string
  @ApiProperty({ type: UserRefDto }) exporter: UserRefDto
  @ApiProperty({ type: [CatalogEntryDto] }) entries: CatalogEntryDto[]
}
