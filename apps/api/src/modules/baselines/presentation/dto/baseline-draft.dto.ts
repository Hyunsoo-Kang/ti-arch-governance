import { BASELINE_ITEM_DESCRIPTION_MAX, DOCUMENT_TEXT_MAX, TITLE_MAX } from '@tig/rules'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator'
import { ARCHITECT_AREAS } from '../../../../shared/authz/index.js'
import { LEVELS } from '../../domain/baseline-body.js'
import { SCOPE_DIVISIONS } from './baseline-enums.js'

export class BaselineScopeDto {
  @ApiProperty({ enum: ['common', 'divisions', 'clients'] })
  @IsIn(['common', 'divisions', 'clients'])
  kind: 'common' | 'divisions' | 'clients'

  @ApiPropertyOptional({ enum: SCOPE_DIVISIONS, isArray: true, description: 'kind=divisions일 때 1개 이상' })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsIn(SCOPE_DIVISIONS, { each: true })
  codes?: string[]

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description: 'kind=clients일 때 고객사 1개 이상(053)',
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('all', { each: true })
  ids?: string[]
}

export class CreateBaselineDto {
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' })
  @IsIn(ARCHITECT_AREAS)
  area: (typeof ARCHITECT_AREAS)[number]

  @ApiProperty({ maxLength: TITLE_MAX })
  @IsString()
  @MaxLength(TITLE_MAX)
  name: string

  @ApiProperty({ type: BaselineScopeDto })
  @ValidateNested()
  @Type(() => BaselineScopeDto)
  scope: BaselineScopeDto

  @ApiPropertyOptional({ maxLength: DOCUMENT_TEXT_MAX, description: '마크다운' })
  @IsOptional()
  @IsString()
  @MaxLength(DOCUMENT_TEXT_MAX)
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

  @ApiPropertyOptional({ maxLength: BASELINE_ITEM_DESCRIPTION_MAX, description: '마크다운' })
  @IsOptional()
  @IsString()
  @MaxLength(BASELINE_ITEM_DESCRIPTION_MAX)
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
  @ApiProperty({ maxLength: TITLE_MAX })
  @IsString()
  @MaxLength(TITLE_MAX)
  name: string

  @ApiProperty({ type: BaselineScopeDto })
  @ValidateNested()
  @Type(() => BaselineScopeDto)
  scope: BaselineScopeDto

  @ApiProperty({ maxLength: DOCUMENT_TEXT_MAX })
  @IsString()
  @MaxLength(DOCUMENT_TEXT_MAX)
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

export class CreatedBaselineDto {
  @ApiProperty({ example: 'BSL-TA-0003' }) code: string
}

/** 053 "이 내용으로 새 초안": 범위만 새로 고른다 */
export class CopyBaselineDto {
  @ApiProperty({ type: BaselineScopeDto })
  @ValidateNested()
  @Type(() => BaselineScopeDto)
  scope: BaselineScopeDto
}
