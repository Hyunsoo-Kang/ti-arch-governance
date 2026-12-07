import { SECTION_PREFIX } from '../../domain/advice.js'
import { TITLE_MAX } from '@tig/rules'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator'
import {
  ARCHITECT_AREAS,
  DIVISION_CODES,
  type ArchitectArea,
  type DivisionCode,
} from '../../../../shared/authz/index.js'
import { PROJECT_KEY } from '../../../../shared/http/project-key.js'

const SCOPE_DIVISIONS = DIVISION_CODES.filter((c) => c !== 'COMMON')

export class AdrPreviewOptionDto {
  @ApiProperty({ maxLength: TITLE_MAX }) @IsString() @Length(1, 120) name: string
  @ApiProperty({ type: [String] }) @IsArray() @ArrayMaxSize(10) @IsString({ each: true }) pros: string[]
  @ApiProperty({ type: [String] }) @IsArray() @ArrayMaxSize(10) @IsString({ each: true }) cons: string[]
}

export class AdrDraftPreviewDto {
  @ApiProperty({ maxLength: TITLE_MAX }) @IsString() @Length(1, 120) title: string
  @ApiProperty({ enum: ARCHITECT_AREAS }) @IsIn(ARCHITECT_AREAS) area: ArchitectArea
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(4)
  @IsIn(SCOPE_DIVISIONS, { each: true })
  divisionCodes: DivisionCode[]
  @ApiProperty({ type: String, nullable: true })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Matches(PROJECT_KEY)
  projectCode: string | null
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true })
  systemIds: string[]
  @ApiProperty({ maxLength: 4000 }) @IsString() @MaxLength(4000) context: string
  @ApiProperty({ type: [AdrPreviewOptionDto] })
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => AdrPreviewOptionDto)
  options: AdrPreviewOptionDto[]
  @ApiProperty({ maxLength: 400 }) @IsString() @MaxLength(400) decision: string
  @ApiProperty({ type: [String] }) @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) grounds: string[]
  @ApiProperty({ type: [String] }) @IsArray() @ArrayMaxSize(50) @IsString({ each: true }) claimKeys: string[]
}

/** 권고 항목 키 목록: 구역 머리글자(SECTION_PREFIX)-번호를 쉼표로 */
const PREFIXES = Object.values(SECTION_PREFIX).join('')
const CLAIM_KEYS = new RegExp(`^[${PREFIXES}]-\\d+(,[${PREFIXES}]-\\d+)*$`)

export class AdrPreviewQueryDto {
  @ApiProperty({ description: '쉼표로 이은 권고 항목 키(P-1,T-2)' })
  @IsString()
  @Matches(CLAIM_KEYS)
  claims: string
}

export class CreatedAdrDraftDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
}

export class RecordApplicationDto {
  @ApiProperty({ enum: ['ground_added'] }) @IsIn(['ground_added']) action: 'ground_added'
  @ApiProperty({ description: '근거를 넣은 초안 CODE@vN' })
  @IsString()
  @Matches(/^(ADR|REV)-\d{4,}@v[1-9]\d*$/)
  target: string
  @ApiProperty({ description: '추가한 근거 인용' }) @IsString() @MaxLength(80) citation: string
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  claimKeys?: string[]
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) findingSeq?: number
}

export class ProvenanceDto {
  @ApiProperty({ format: 'uuid' }) requestId: string
  @ApiProperty() displayId: string
  @ApiProperty({ enum: ['adr_draft_created', 'ground_added'] }) action: string
  @ApiProperty({ type: String, nullable: true }) citation: string | null
  @ApiProperty({ type: [String] }) claimKeys: string[]
  @ApiProperty({ format: 'date-time' }) createdAt: string
}
