import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator'
import { PROJECT_FILTER } from '../../../../shared/http/project-key.js'
import { ProjectRefDto } from '../../../taxonomy/index.js'
import { ARCHITECT_AREAS } from '../../../../shared/authz/index.js'
import { UserRefDto } from '../../../artifacts/index.js'
import { PrincipleActionableDto, PrincipleScopeViewDto, SCOPE_DIVISIONS } from './principle.dto.js'

export class CatalogQueryDto {
  @ApiPropertyOptional({ enum: SCOPE_DIVISIONS, description: '이 부문과 전사 공통 원칙만' })
  @IsOptional()
  @IsIn(SCOPE_DIVISIONS)
  division?: (typeof SCOPE_DIVISIONS)[number]

  @ApiPropertyOptional({ description: '067 프로젝트 `{부문}/{코드}` 또는 none' })
  @IsOptional()
  @Matches(PROJECT_FILTER)
  project?: string
}

export class CatalogEntryDto {
  @ApiProperty() code: string
  @ApiProperty() citation: string
  @ApiProperty() name: string
  @ApiProperty({ type: PrincipleScopeViewDto }) scope: PrincipleScopeViewDto
  @ApiProperty({ enum: ['principle@1', 'principle@2'] }) bodySchema: 'principle@1' | 'principle@2'
  @ApiProperty() statement: string
  @ApiProperty() rationale: string
  @ApiProperty() implications: string
  @ApiProperty({ type: PrincipleActionableDto, nullable: true }) actionable: PrincipleActionableDto | null
  @ApiProperty({ format: 'date-time' }) approvedAt: string
  @ApiProperty() needsReview: boolean
  @ApiProperty({ type: ProjectRefDto, nullable: true, description: '067 프로젝트' })
  project: ProjectRefDto | null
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

  @ApiPropertyOptional({ description: '067 프로젝트 `{부문}/{코드}` 또는 none' })
  @IsOptional()
  @Matches(PROJECT_FILTER)
  project?: string
}

export class ExportResultDto {
  @ApiProperty() exportId: string
  @ApiProperty({ format: 'date-time' }) exportedAt: string
  @ApiProperty({ type: UserRefDto }) exporter: UserRefDto
  @ApiProperty({ type: [CatalogEntryDto] }) entries: CatalogEntryDto[]
}
