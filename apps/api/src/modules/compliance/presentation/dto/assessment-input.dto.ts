import { REASON_MAX, REASON_MIN, TITLE_MAX } from '@tig/rules'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator'
import { ITEM_KEY, type Judgment, JUDGMENTS, type SelfAnswer, SELF_ANSWERS } from '../../domain/cmp-body.js'
import { ISO_DAY } from '../../../../shared/time/date.js'
import { CitationRefDto, CmpLinkDto } from './common.dto.js'

export class CreateAdhocDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() systemId: string
  @ApiProperty({ format: 'uuid' }) @IsUUID() templateId: string

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  selfCheckerId?: string | null

  @ApiPropertyOptional({ maxLength: TITLE_MAX })
  @IsOptional()
  @IsString()
  @MaxLength(TITLE_MAX)
  title?: string
}

export class CreatedAssessmentDto {
  @ApiProperty() code: string
}

export class AssigneesDto {
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() assessorId?: string

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  selfCheckerId?: string | null
}

export class SelfCheckInputDto {
  @ApiProperty({ type: String, enum: SELF_ANSWERS, nullable: true })
  @IsIn([...SELF_ANSWERS, null])
  answer: SelfAnswer | null

  @ApiPropertyOptional({ maxLength: REASON_MAX })
  @IsOptional()
  @IsString()
  @MaxLength(REASON_MAX)
  note?: string

  @ApiPropertyOptional({ type: [CmpLinkDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => CmpLinkDto)
  links?: CmpLinkDto[]

  @ApiPropertyOptional({ type: [CitationRefDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => CitationRefDto)
  citations?: CitationRefDto[]
}

export class SelfItemInputDto {
  @ApiProperty({ pattern: '^[KB]-\\d+$' }) @IsString() @Matches(ITEM_KEY) key: string
  @ApiProperty({ type: SelfCheckInputDto })
  @ValidateNested()
  @Type(() => SelfCheckInputDto)
  self: SelfCheckInputDto
}

export class TechnologyRemoveDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() technologyId: string
  @ApiProperty({ minLength: 5, maxLength: 500 }) @IsString() @MinLength(5) @MaxLength(500) reason: string
}

export class TechnologyChangeDto {
  @ApiPropertyOptional({ type: [String], format: 'uuid' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(60)
  @IsUUID('all', { each: true })
  add?: string[]

  @ApiPropertyOptional({ type: [TechnologyRemoveDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TechnologyRemoveDto)
  remove?: TechnologyRemoveDto[]
}

export class SaveSelfCheckDto {
  @ApiPropertyOptional({ type: [SelfItemInputDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => SelfItemInputDto)
  items?: SelfItemInputDto[]

  @ApiPropertyOptional({ type: TechnologyChangeDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => TechnologyChangeDto)
  technologies?: TechnologyChangeDto
}

export class JudgmentInputDto {
  @ApiProperty({ type: String, enum: JUDGMENTS, nullable: true })
  @IsIn([...JUDGMENTS, null])
  value: Judgment | null

  @ApiPropertyOptional({ maxLength: REASON_MAX })
  @IsOptional()
  @IsString()
  @MaxLength(REASON_MAX)
  note?: string

  @ApiPropertyOptional({ type: [CitationRefDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => CitationRefDto)
  citations?: CitationRefDto[]
}

export class ExceptionInputDto {
  @ApiProperty({ enum: ['adr', 'own'] }) @IsIn(['adr', 'own']) kind: 'adr' | 'own'

  @ApiPropertyOptional({ type: CitationRefDto, description: 'kind = adr' })
  @IsOptional()
  @ValidateNested()
  @Type(() => CitationRefDto)
  adr?: CitationRefDto

  @ApiPropertyOptional({ minLength: REASON_MIN, maxLength: REASON_MAX, description: 'kind = own' })
  @IsOptional()
  @IsString()
  @MaxLength(REASON_MAX)
  reason?: string

  @ApiPropertyOptional({ format: 'date', description: 'kind = own, 승인일 + 12개월 이내' })
  @IsOptional()
  @IsString()
  @Matches(ISO_DAY)
  expiresOn?: string
}

export class JudgmentItemInputDto {
  @ApiProperty({ pattern: '^[KB]-\\d+$' }) @IsString() @Matches(ITEM_KEY) key: string

  @ApiPropertyOptional({ type: JudgmentInputDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => JudgmentInputDto)
  judgment?: JudgmentInputDto

  @ApiPropertyOptional({
    type: ExceptionInputDto,
    nullable: true,
    description: '판정 exception일 때 필수, null이면 지움',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => ExceptionInputDto)
  exception?: ExceptionInputDto | null
}

export class SaveJudgmentDto {
  @ApiPropertyOptional({ type: [JudgmentItemInputDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => JudgmentItemInputDto)
  items?: JudgmentItemInputDto[]

  @ApiPropertyOptional({ type: TechnologyChangeDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => TechnologyChangeDto)
  technologies?: TechnologyChangeDto
}
