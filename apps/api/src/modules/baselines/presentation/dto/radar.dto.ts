import { TechIntelDto } from '../../../tech-intel/index.js'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsIn, IsOptional, IsUUID } from 'class-validator'
import { ARCHITECT_AREAS } from '../../../../shared/authz/index.js'
import { LEVELS } from '../../domain/baseline-body.js'
import { SCOPE_DIVISIONS } from './baseline-enums.js'
import { ItemCategoryDto, SpecDto, TechnologyBriefDto } from './baseline-version.dto.js'

export class RadarQueryDto {
  @ApiPropertyOptional({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' })
  @IsOptional()
  @IsIn(ARCHITECT_AREAS)
  area?: (typeof ARCHITECT_AREAS)[number]

  @ApiPropertyOptional({ enum: SCOPE_DIVISIONS, description: '고르면 전사 공통 + 그 부문, 부문 재정의 적용' })
  @IsOptional()
  @IsIn(SCOPE_DIVISIONS)
  division?: (typeof SCOPE_DIVISIONS)[number]

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      '고르면 그 고객사 맥락(053) — 고객사 부문 + 전사 공통 + 그 고객사 기준선, 고객사 항목이 앞선다',
  })
  @IsOptional()
  @IsUUID()
  clientId?: string
}

export class RadarSourceDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() itemNo: number
  @ApiProperty() name: string
  @ApiProperty({ type: [String] }) scope: string[]
  @ApiProperty({ description: '고객사 기준선 항목(053)' }) client: boolean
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
  @ApiProperty({
    type: TechIntelDto,
    nullable: true,
    description: '043 공식 동향. 출처를 모르는 기술은 null',
  })
  intel: TechIntelDto | null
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
