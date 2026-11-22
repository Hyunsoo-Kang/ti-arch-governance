import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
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
  Max,
  Min,
} from 'class-validator'

export const SCHEMES = ['architect_area', 'tech_category'] as const
const toBool = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value

export class TaxonomyTermDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ enum: SCHEMES, enumName: 'TaxonomyScheme' }) scheme: string
  @ApiProperty({ example: 'cloud' }) code: string
  @ApiProperty({ example: '클라우드' }) label: string
  @ApiProperty() active: boolean
  @ApiPropertyOptional({ description: '이 분류가 붙은 산출물 수(목록 조회에서만)' }) usage?: number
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

  @ApiProperty({ minLength: 1, maxLength: 50 })
  @IsString()
  @Length(1, 50)
  label: string
}

export class UpdateTermDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: 50 })
  @IsOptional()
  @IsString()
  @Length(1, 50)
  label?: string

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  active?: boolean
}

export class SuggestQueryDto {
  @ApiProperty({ minLength: 1, maxLength: 50 })
  @IsString()
  @Length(1, 50)
  q: string
}

export class TechnologyRefDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
}

export class TechnologyDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ example: 'PostgreSQL' }) name: string
  @ApiProperty({ type: [String] }) aliases: string[]
  @ApiProperty({ type: TaxonomyTermDto }) defaultCategory: TaxonomyTermDto
  @ApiProperty() active: boolean
  @ApiProperty({ type: TechnologyRefDto, nullable: true }) mergedInto: TechnologyRefDto | null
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

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number
}

export class CreateTechnologyDto {
  @ApiProperty({ minLength: 1, maxLength: 120 })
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
  @ApiPropertyOptional({ minLength: 1, maxLength: 120 })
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
