import { TECH_NAME_MAX, TERM_LABEL_MAX } from '@tig/rules'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform } from 'class-transformer'
import { SPEC_BOUNDS, SPEC_TYPES } from '../../../../shared/spec/spec-field.js'
import { RELATION_KINDS } from '../../domain/technology-relation.js'
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Min,
} from 'class-validator'
import { PageLimit, PageNumber } from '../../../../shared/http/pagination.js'
import { toBool } from '../../../../shared/http/query-transforms.js'

export const SCHEMES = ['architect_area', 'tech_category'] as const

export class SpecFieldDto {
  @ApiProperty({ pattern: '^[a-z][a-z0-9_]{0,29}$' }) key: string
  @ApiProperty({ maxLength: 40 }) label: string
  @ApiProperty({ enum: SPEC_TYPES, enumName: 'SpecType' }) type: string
  @ApiProperty({ type: String, nullable: true, maxLength: 10 }) unit: string | null
  @ApiProperty({ enum: SPEC_BOUNDS, enumName: 'SpecBound', nullable: true }) bound: string | null
  @ApiProperty({ type: [String] }) options: string[]
}

export class TaxonomyTermDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ enum: SCHEMES, enumName: 'TaxonomyScheme' }) scheme: string
  @ApiProperty({ example: 'cloud' }) code: string
  @ApiProperty({ example: '클라우드' }) label: string
  @ApiProperty() active: boolean
  @ApiPropertyOptional({ description: '이 분류가 붙은 산출물 수(목록 조회에서만)' }) usage?: number
}

/** 분류 관리·선택용: 2단계 구조와 스펙 틀까지 */
export class TaxonomyTermDetailDto extends TaxonomyTermDto {
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: '기술 카테고리 대분류 id(소분류만)',
  })
  parentId: string | null
  @ApiProperty({ type: [SpecFieldDto], description: '소분류 스펙 틀(대분류·영역은 빈 배열)' })
  specTemplate: SpecFieldDto[]
}

export class TagDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ example: 'kafka' }) name: string
}

export class TermsQueryDto {
  @ApiProperty({ enum: SCHEMES, enumName: 'TaxonomyScheme' })
  @IsIn(SCHEMES)
  scheme: (typeof SCHEMES)[number]

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  includeInactive?: boolean
}

export class CreateTermDto {
  @ApiProperty({ pattern: '^[a-z][a-z0-9-]{1,39}$' })
  @Matches(/^[a-z][a-z0-9-]{1,39}$/)
  code: string

  @ApiProperty({ minLength: 1, maxLength: TERM_LABEL_MAX })
  @IsString()
  @Length(1, TERM_LABEL_MAX)
  label: string

  @ApiPropertyOptional({ format: 'uuid', description: '대분류 id. 주면 소분류로 만든다' })
  @IsOptional()
  @IsUUID()
  parentId?: string

  @ApiPropertyOptional({ type: [SpecFieldDto], description: '소분류 스펙 틀(최대 12칸)' })
  @IsOptional()
  @IsArray()
  specTemplate?: unknown[]
}

export class UpdateTermDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: TERM_LABEL_MAX })
  @IsOptional()
  @IsString()
  @Length(1, TERM_LABEL_MAX)
  label?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  active?: boolean

  @ApiPropertyOptional({ type: [SpecFieldDto], description: '소분류 스펙 틀 교체(최대 12칸)' })
  @IsOptional()
  @IsArray()
  specTemplate?: unknown[]

  @ApiPropertyOptional({ minimum: 0, description: '같은 상위 안의 표시 순서' })
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number
}

export class SuggestQueryDto {
  @ApiProperty({ minLength: 1, maxLength: TERM_LABEL_MAX })
  @IsString()
  @Length(1, TERM_LABEL_MAX)
  q: string
}

export class TechnologyRefDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
}

export class TechnologyCategoryDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ enum: SCHEMES, enumName: 'TaxonomyScheme' }) scheme: string
  @ApiProperty() code: string
  @ApiProperty() label: string
  @ApiProperty() active: boolean
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) parentId: string | null
}

export class TechnologyRelationDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ enum: RELATION_KINDS, enumName: 'TechnologyRelationKind' }) kind: string
  @ApiProperty({ enum: ['out', 'in'], description: 'out = 이 기술 → 상대, in = 상대 → 이 기술' })
  direction: 'out' | 'in'
  @ApiProperty({ type: TechnologyRefDto }) technology: TechnologyRefDto
  @ApiProperty({ type: String, nullable: true, maxLength: 100 }) versionNote: string | null
}

export class TechnologyDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ example: 'PostgreSQL' }) name: string
  @ApiProperty({ type: [String] }) aliases: string[]
  @ApiProperty({ type: TechnologyCategoryDto }) defaultCategory: TechnologyCategoryDto
  @ApiProperty() active: boolean
  @ApiProperty({ type: TechnologyRefDto, nullable: true }) mergedInto: TechnologyRefDto | null
  @ApiProperty({ type: [TechnologyRelationDto] }) relations: TechnologyRelationDto[]
}

export class CreateRelationDto {
  @ApiProperty({ format: 'uuid', description: '도착 기술' })
  @IsUUID()
  toId: string

  @ApiProperty({ enum: RELATION_KINDS, enumName: 'TechnologyRelationKind' })
  @IsIn(RELATION_KINDS)
  kind: (typeof RELATION_KINDS)[number]

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 100, example: '3.x는 Java 17 이상' })
  @IsOptional()
  @IsString()
  @Length(0, 100)
  versionNote?: string | null
}

export class TechnologyPageDto {
  @ApiProperty({ type: [TechnologyDto] }) items: TechnologyDto[]
  @ApiProperty() total: number
  @ApiProperty() page: number
  @ApiProperty() limit: number
}

export class TechnologyQueryDto {
  @ApiPropertyOptional({ maxLength: 60 })
  @IsOptional()
  @IsString()
  @Length(0, 60)
  q?: string

  @ApiPropertyOptional({ default: false, description: '사용 중지·병합된 기술 포함(관리 화면)' })
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  includeInactive?: boolean

  @ApiPropertyOptional({
    format: 'uuid',
    description: '기술 분류로 좁히기 — 대분류면 그 아래 소분류 전부(051 기술 고르기 목록)',
  })
  @IsOptional()
  @IsUUID()
  categoryId?: string

  @PageNumber()
  page?: number

  @PageLimit()
  limit?: number
}

export class CreateTechnologyDto {
  @ApiProperty({ minLength: 1, maxLength: TECH_NAME_MAX })
  @IsString()
  @Length(1, 120)
  name: string

  @ApiPropertyOptional({ type: [String], maxItems: 10 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @Length(1, 60, { each: true })
  aliases?: string[]

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  defaultCategoryId: string
}

export class UpdateTechnologyDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: TECH_NAME_MAX })
  @IsOptional()
  @IsString()
  @Length(1, 120)
  name?: string

  @ApiPropertyOptional({ type: [String], maxItems: 10 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @Length(1, 60, { each: true })
  aliases?: string[]

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  defaultCategoryId?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  active?: boolean
}

export class MergeTechnologyDto {
  @ApiProperty({ format: 'uuid', description: '남는 기술' })
  @IsUUID()
  intoId: string
}
