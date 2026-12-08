import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform } from 'class-transformer'
import { IsArray, IsBoolean, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'
import { ARCHITECT_AREAS } from '../../../../shared/authz/index.js'
import { TagDto, TaxonomyTermDto } from '../../../taxonomy/index.js'
import { PageLimit, PageNumber } from '../../../../shared/http/pagination.js'
import { SCOPE_DIVISIONS, STATUSES } from './baseline-enums.js'
import { ScopeViewDto } from './baseline-version.dto.js'
import { toArray } from '../../../../shared/http/query-transforms.js'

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

  @ApiPropertyOptional({ format: 'uuid', description: '이 고객사 범위 문서만(053)' })
  @IsOptional()
  @IsUUID()
  clientId?: string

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

  @PageNumber()
  page?: number

  @PageLimit()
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
