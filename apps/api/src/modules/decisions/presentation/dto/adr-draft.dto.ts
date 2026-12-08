import {
  ADR_LINE_MAX,
  ADR_LINES_MAX,
  ADR_OPTIONS_MAX,
  DOCUMENT_TEXT_MAX,
  GROUNDS_MAX,
  ITEM_BODY_MAX,
  TECHNOLOGIES_MAX,
  TITLE_MAX,
} from '@tig/rules'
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
import { PROJECT_KEY } from '../../../../shared/http/project-key.js'
import { ARCHITECT_AREAS } from '../../../../shared/authz/index.js'
import { SYSTEMS_MAX } from '../../domain/adr-body.js'
import { SUPERSEDES_MAX } from '../../domain/supersede.js'
import { SCOPE_DIVISIONS } from './adr-enums.js'

export class AdrScopeDto {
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

export class CreateAdrDto {
  @ApiProperty({ maxLength: TITLE_MAX })
  @IsString()
  @MaxLength(TITLE_MAX)
  title: string

  @ApiProperty({
    enum: ARCHITECT_AREAS,
    enumName: 'ArchitectArea',
    description: '주 아키텍처 영역(검토 자격)',
  })
  @IsIn(ARCHITECT_AREAS)
  area: (typeof ARCHITECT_AREAS)[number]

  @ApiProperty({ type: AdrScopeDto })
  @ValidateNested()
  @Type(() => AdrScopeDto)
  scope: AdrScopeDto

  @ApiPropertyOptional({ description: '007 프로젝트 `{부문}/{코드}`' })
  @IsOptional()
  @Matches(PROJECT_KEY)
  projectCode?: string
}

export class OptionInputDto {
  @ApiPropertyOptional({ minimum: 1, description: '기존 대안 번호. 새 대안은 생략' })
  @IsOptional()
  @IsInt()
  @Min(1)
  no?: number

  @ApiProperty({ maxLength: TITLE_MAX })
  @IsString()
  @MaxLength(TITLE_MAX)
  name: string

  @ApiPropertyOptional({ maxLength: ITEM_BODY_MAX })
  @IsOptional()
  @IsString()
  @MaxLength(ITEM_BODY_MAX)
  description?: string

  @ApiPropertyOptional({ type: [String], maxItems: ADR_LINES_MAX })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(ADR_LINES_MAX)
  @IsString({ each: true })
  @MaxLength(ADR_LINE_MAX, { each: true })
  pros?: string[]

  @ApiPropertyOptional({ type: [String], maxItems: ADR_LINES_MAX })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(ADR_LINES_MAX)
  @IsString({ each: true })
  @MaxLength(ADR_LINE_MAX, { each: true })
  cons?: string[]
}

export class DecisionInputDto {
  @ApiProperty({ example: 'no:2', description: '기존 대안 "no:{번호}", 새 대안 "index:{배열 위치}"' })
  @Matches(/^(no|index):\d+$/)
  optionKey: string

  @ApiProperty({ maxLength: DOCUMENT_TEXT_MAX })
  @IsString()
  @MaxLength(DOCUMENT_TEXT_MAX)
  rationale: string
}

export class ConsequencesDto {
  @ApiProperty({ type: [String], maxItems: ADR_LINES_MAX })
  @IsArray()
  @ArrayMaxSize(ADR_LINES_MAX)
  @IsString({ each: true })
  @MaxLength(ADR_LINE_MAX, { each: true })
  positive: string[]

  @ApiProperty({ type: [String], maxItems: ADR_LINES_MAX })
  @IsArray()
  @ArrayMaxSize(ADR_LINES_MAX)
  @IsString({ each: true })
  @MaxLength(ADR_LINE_MAX, { each: true })
  negative: string[]

  @ApiProperty({ type: [String], maxItems: ADR_LINES_MAX })
  @IsArray()
  @ArrayMaxSize(ADR_LINES_MAX)
  @IsString({ each: true })
  @MaxLength(ADR_LINE_MAX, { each: true })
  risks: string[]
}

export class EditAdrDraftDto {
  @ApiProperty({ maxLength: TITLE_MAX })
  @IsString()
  @MaxLength(TITLE_MAX)
  title: string

  @ApiProperty({ type: AdrScopeDto })
  @ValidateNested()
  @Type(() => AdrScopeDto)
  scope: AdrScopeDto

  @ApiProperty({ maxLength: DOCUMENT_TEXT_MAX })
  @IsString()
  @MaxLength(DOCUMENT_TEXT_MAX)
  context: string

  @ApiProperty({ type: [String], maxItems: ADR_LINES_MAX })
  @IsArray()
  @ArrayMaxSize(ADR_LINES_MAX)
  @IsString({ each: true })
  @MaxLength(ADR_LINE_MAX, { each: true })
  drivers: string[]

  @ApiProperty({ type: [OptionInputDto], maxItems: ADR_OPTIONS_MAX })
  @IsArray()
  @ArrayMaxSize(ADR_OPTIONS_MAX)
  @ValidateNested({ each: true })
  @Type(() => OptionInputDto)
  options: OptionInputDto[]

  @ApiProperty({ type: DecisionInputDto, nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => DecisionInputDto)
  decision: DecisionInputDto | null

  @ApiProperty({ type: ConsequencesDto })
  @ValidateNested()
  @Type(() => ConsequencesDto)
  consequences: ConsequencesDto

  @ApiProperty({ type: [String], maxItems: TECHNOLOGIES_MAX })
  @IsArray()
  @ArrayMaxSize(TECHNOLOGIES_MAX)
  @IsUUID('all', { each: true })
  technologyIds: string[]

  @ApiProperty({ type: [String], maxItems: SYSTEMS_MAX })
  @IsArray()
  @ArrayMaxSize(SYSTEMS_MAX)
  @IsUUID('all', { each: true })
  systemIds: string[]

  @ApiProperty({
    type: [String],
    maxItems: GROUNDS_MAX,
    description: '"PRN-TA-0002@v1" 또는 "BSL-TA-0003@v2 #7"',
  })
  @IsArray()
  @ArrayMaxSize(GROUNDS_MAX)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  grounds: string[]

  @ApiProperty({ type: [String], maxItems: SUPERSEDES_MAX, description: '대체할 ADR 코드' })
  @IsArray()
  @ArrayMaxSize(SUPERSEDES_MAX)
  @Matches(/^ADR-\d{4,}$/, { each: true })
  supersedes: string[]
}

export class CreatedAdrDto {
  @ApiProperty({ example: 'ADR-0046' }) code: string
  @ApiProperty() proposal: boolean
}

/** 053 "이 내용으로 새 초안": 범위만 새로 고른다 */
export class CopyAdrDto {
  @ApiProperty({ type: AdrScopeDto })
  @ValidateNested()
  @Type(() => AdrScopeDto)
  scope: AdrScopeDto
}
