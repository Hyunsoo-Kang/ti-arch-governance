import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform } from 'class-transformer'
import { IsBoolean, IsIn, IsOptional, IsString, Length, Matches } from 'class-validator'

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
