import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator'
import { PROJECT_FILTER } from '../../../../shared/http/project-key.js'
import { ARCHITECT_AREAS } from '../../../../shared/authz/index.js'
import { PageLimit, PageNumber } from '../../../../shared/http/pagination.js'
import { TECHNOLOGY_COUNT_MAX } from '../../application/adr-queries.js'
import { LIST_STATUSES, SCOPE_DIVISIONS } from './adr-enums.js'
import { toBool } from '../../../../shared/http/query-transforms.js'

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

  @ApiPropertyOptional({ format: 'uuid', description: '이 고객사 범위 문서만(053)' })
  @IsOptional()
  @IsUUID()
  clientId?: string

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

  @PageNumber()
  page?: number

  @PageLimit()
  limit?: number
}

/** 여러 기술의 결정 건수 조회(쉼표로 구분한 기술 ID, 최대 100개) */
export class TechnologyDecisionCountsQueryDto {
  @ApiProperty({ type: String, description: `쉼표로 구분한 기술 ID(최대 ${TECHNOLOGY_COUNT_MAX}개)` })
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
  @ArrayMaxSize(TECHNOLOGY_COUNT_MAX)
  @IsUUID('all', { each: true })
  ids: string[]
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
