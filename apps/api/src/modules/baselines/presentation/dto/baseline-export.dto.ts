import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsIn, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator'
import { ARCHITECT_AREAS } from '../../../../shared/authz/index.js'
import { UserRefDto } from '../../../artifacts/index.js'
import { SCOPE_DIVISIONS } from './baseline-enums.js'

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
