import { DOCUMENT_TEXT_MAX, ITEM_BODY_MAX, TITLE_MAX } from '@tig/rules'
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
import { SCOPE_DIVISIONS } from './adr-enums.js'

export class AdrScopeDto {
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

  @ApiPropertyOptional({ type: [String], maxItems: 20 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  pros?: string[]

  @ApiPropertyOptional({ type: [String], maxItems: 20 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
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
  @ApiProperty({ type: [String], maxItems: 20 })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  positive: string[]

  @ApiProperty({ type: [String], maxItems: 20 })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  negative: string[]

  @ApiProperty({ type: [String], maxItems: 20 })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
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

  @ApiProperty({ type: [String], maxItems: 20 })
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  drivers: string[]

  @ApiProperty({ type: [OptionInputDto], maxItems: 10 })
  @IsArray()
  @ArrayMaxSize(10)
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

  @ApiProperty({ type: [String], maxItems: 30 })
  @IsArray()
  @ArrayMaxSize(30)
  @IsUUID('all', { each: true })
  technologyIds: string[]

  @ApiProperty({ type: [String], maxItems: 10 })
  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID('all', { each: true })
  systemIds: string[]

  @ApiProperty({ type: [String], maxItems: 30, description: '"PRN-TA-0002@v1" 또는 "BSL-TA-0003@v2 #7"' })
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  grounds: string[]

  @ApiProperty({ type: [String], maxItems: 5, description: '대체할 ADR 코드' })
  @IsArray()
  @ArrayMaxSize(5)
  @Matches(/^ADR-\d{4,}$/, { each: true })
  supersedes: string[]
}

export class CreatedAdrDto {
  @ApiProperty({ example: 'ADR-0046' }) code: string
  @ApiProperty() proposal: boolean
}
