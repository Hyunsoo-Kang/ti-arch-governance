import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
import {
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
} from 'class-validator'
import { ARCHITECT_AREAS, DIVISION_CODES } from '../../../../shared/authz/index.js'
import { PROJECT_FILTER } from '../../../../shared/http/project-key.js'
import { UserRefDto, VERSION_STATUSES } from '../../../artifacts/index.js'
import { ProjectRefDto } from '../../../taxonomy/index.js'
import { REVIEW_LIST_STATUSES } from '../../domain/gate-state.js'
import { RESULTS } from '../../domain/result.js'
import { CycleDto } from './cycle.dto.js'
import { ReviewVersionDto } from './review.dto.js'
import { toBool } from '../../../../shared/http/query-transforms.js'

const PROGRESS_STATUSES = [...VERSION_STATUSES, 'discarded'] as const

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
  @ApiPropertyOptional({ enum: REVIEW_LIST_STATUSES })
  @IsOptional()
  @IsIn(REVIEW_LIST_STATUSES)
  status?: (typeof REVIEW_LIST_STATUSES)[number]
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
