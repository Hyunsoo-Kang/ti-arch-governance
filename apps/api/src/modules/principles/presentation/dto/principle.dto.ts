import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator'
import { ARCHITECT_AREAS, DIVISION_CODES } from '../../../../shared/authz/index.js'
import { LinkDto, UserRefDto } from '../../../artifacts/index.js'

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
