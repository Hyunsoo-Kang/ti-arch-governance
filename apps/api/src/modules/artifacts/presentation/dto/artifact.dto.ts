import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator'
import { ARCHITECT_AREAS, DIVISION_CODES, type DivisionCode } from '../../../../shared/authz/index.js'
import { ProjectRefDto, TagDto, TaxonomyTermDto } from '../../../taxonomy/index.js'
import { DivisionDto } from '../../../users/index.js'
import { VERSION_STATUSES, type VersionStatus } from '../../domain/version-status.js'
import { PageLimit } from '../../../../shared/http/pagination.js'
import { toArray } from '../../../../shared/http/query-transforms.js'

const TYPES = ['PRN', 'BSL', 'ADR', 'REV', 'CMP'] as const

export class UserRefDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty({ description: 'false면 "비활성 사용자"로 표시' }) active: boolean
}

export class ArtifactClientRefDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ example: '삼성생명' }) name: string
}

export class ArtifactSummaryDto {
  @ApiProperty({ example: 'PRN-AA-0007' }) code: string
  @ApiProperty({ enum: TYPES, enumName: 'ArtifactType' }) type: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea', type: String, nullable: true })
  architectArea: string | null
  @ApiProperty({ type: [DivisionDto] }) divisions: DivisionDto[]
  @ApiProperty({ type: [ArtifactClientRefDto], description: '고객사 범위면 그 고객사(053)' })
  clients: ArtifactClientRefDto[]
  @ApiProperty({ type: [TaxonomyTermDto] }) terms: TaxonomyTermDto[]
  @ApiProperty({ type: [TagDto] }) tags: TagDto[]
  @ApiProperty({ description: '볼 수 있는 가장 최신 버전의 제목' }) title: string
  @ApiProperty({ enum: VERSION_STATUSES, enumName: 'VersionStatus' }) status: VersionStatus
  @ApiProperty() needsReview: boolean
  @ApiProperty() latestVersionNo: number
  @ApiProperty({ type: Number, nullable: true }) approvedVersionNo: number | null
  @ApiProperty({ type: ProjectRefDto, nullable: true }) project: ProjectRefDto | null
  @ApiProperty({ format: 'date-time' }) updatedAt: string
}

export class ArtifactPageDto {
  @ApiProperty({ type: [ArtifactSummaryDto] }) items: ArtifactSummaryDto[]
  @ApiProperty({ type: String, nullable: true }) nextCursor: string | null
}

export class ArtifactVersionItemDto {
  @ApiProperty() versionNo: number
  @ApiProperty({ enum: VERSION_STATUSES, enumName: 'VersionStatus' }) status: VersionStatus
  @ApiProperty() needsReview: boolean
  @ApiProperty() title: string
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) approvedAt: string | null
}

export class ArtifactDetailDto {
  @ApiProperty({ example: 'PRN-AA-0007' }) code: string
  @ApiProperty({ enum: TYPES, enumName: 'ArtifactType' }) type: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea', type: String, nullable: true })
  architectArea: string | null
  @ApiProperty({ type: [DivisionDto] }) divisions: DivisionDto[]
  @ApiProperty({ type: UserRefDto }) author: UserRefDto
  @ApiProperty({ type: UserRefDto }) owner: UserRefDto
  @ApiProperty({ enum: ['active', 'deprecated'] }) lifecycle: 'active' | 'deprecated'
  @ApiProperty() latestVersionNo: number
  @ApiProperty({ type: Number, nullable: true }) approvedVersionNo: number | null
  @ApiProperty({ type: [ArtifactVersionItemDto] }) versions: ArtifactVersionItemDto[]
  @ApiProperty({ type: [TaxonomyTermDto] }) terms: TaxonomyTermDto[]
  @ApiProperty({ type: [TagDto] }) tags: TagDto[]
  @ApiProperty({ type: ProjectRefDto, nullable: true }) project: ProjectRefDto | null
  @ApiProperty({ description: '이전 부문 본인 작성 문서 등 수정할 수 없는 상태' }) readOnly: boolean
  @ApiProperty() etag: string
}

export class ArtifactVersionDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty({ example: 'PRN-AA-0007@v3' }) citation: string
  @ApiProperty({ enum: VERSION_STATUSES, enumName: 'VersionStatus' }) status: VersionStatus
  @ApiProperty({ description: '상위 산출물 개정으로 붙는 표시. 상태가 아니다' }) needsReview: boolean
  @ApiProperty() title: string
  @ApiProperty() summary: string
  @ApiProperty({ type: Object }) body: unknown
  @ApiProperty() bodySchema: string
  @ApiProperty({ type: UserRefDto, nullable: true }) approvedBy: UserRefDto | null
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) approvedAt: string | null
  @ApiProperty({ type: String, nullable: true, description: '대체한 버전 인용' }) supersedes: string | null
  @ApiProperty({ format: 'date-time' }) createdAt: string
}

export class LinkDto {
  @ApiProperty({ example: 'PRN-AA-0007@v2' }) citation: string
  @ApiProperty({ type: String, nullable: true }) title: string | null
  @ApiProperty({ enum: ['grounds', 'applies', 'supersedes', 'relates', 'extends', 'evidence'] })
  relation: string
  @ApiProperty() needsReview: boolean
  @ApiProperty() accessible: boolean
  @ApiProperty({ enum: VERSION_STATUSES, enumName: 'VersionStatus', nullable: true })
  targetStatus: VersionStatus | null
}

export class LinksDto {
  @ApiProperty({ type: [LinkDto] }) upstream: LinkDto[]
  @ApiProperty({ type: [LinkDto] }) downstream: LinkDto[]
}

export class ListArtifactsQueryDto {
  @ApiPropertyOptional({ enum: TYPES, enumName: 'ArtifactType' })
  @IsOptional()
  @IsIn(TYPES)
  type?: (typeof TYPES)[number]

  @ApiPropertyOptional({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' })
  @IsOptional()
  @IsIn(ARCHITECT_AREAS)
  architectArea?: (typeof ARCHITECT_AREAS)[number]

  @ApiPropertyOptional({ maxLength: 100, description: 'ID 접두·제목·본문 검색' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string

  @ApiPropertyOptional({ enum: DIVISION_CODES, enumName: 'DivisionCode' })
  @IsOptional()
  @IsIn(DIVISION_CODES)
  divisionCode?: DivisionCode

  @ApiPropertyOptional({ enum: VERSION_STATUSES, enumName: 'VersionStatus' })
  @IsOptional()
  @IsIn(VERSION_STATUSES)
  status?: VersionStatus

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  needsReview?: boolean

  @ApiPropertyOptional({ type: [String], format: 'uuid', maxItems: 10, description: '모두 가진 산출물만' })
  @IsOptional()
  @Transform(toArray)
  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID('all', { each: true })
  termId?: string[]

  @ApiPropertyOptional({ type: [String], maxItems: 10, description: '모두 가진 산출물만' })
  @IsOptional()
  @Transform(toArray)
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(50, { each: true })
  tag?: string[]

  @ApiPropertyOptional({ description: '프로젝트 `{부문}/{코드}` 또는 none(프로젝트 없음) — 007' })
  @IsOptional()
  @IsString()
  @Matches(/^(none|[A-Z]+\/[A-Z0-9][A-Z0-9-]{1,19})$/)
  project?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  cursor?: string

  @PageLimit()
  limit?: number
}

export class DeprecateDto {
  @ApiProperty({ minLength: 1, maxLength: 500 })
  @IsString()
  @Length(1, 500)
  reason: string
}

export class UpdateMetadataDto {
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
  @Length(1, 50, { each: true })
  tags?: string[]

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: '007 프로젝트 `{부문}/{코드}`(ADR·리뷰만), null이면 해제',
  })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Matches(/^[A-Z]+\/[A-Z0-9][A-Z0-9-]{1,19}$/)
  projectCode?: string | null
}

export class ArtifactSourceDto {
  @ApiProperty({ example: 'PRN-TA-0003' }) code: string
  @ApiProperty({ enum: TYPES, enumName: 'ArtifactType' }) type: string
  @ApiProperty({ type: String, nullable: true, description: '원본을 볼 수 없으면 null' }) title: string | null
  @ApiProperty({ description: '복사한 원본 판' }) copiedVersionNo: number
  @ApiProperty({ description: '담당자가 확인한 원본 판' }) ackedVersionNo: number
  @ApiProperty({ type: Number, nullable: true }) approvedVersionNo: number | null
  @ApiProperty() deprecated: boolean
  @ApiProperty({ description: '확인한 판보다 새 판이 승인됨' }) changed: boolean
  @ApiProperty() canAck: boolean
}

export class ArtifactSourceResponseDto {
  @ApiProperty({ type: ArtifactSourceDto, nullable: true, description: '복사본이 아니면 null (053)' })
  source: ArtifactSourceDto | null
}
