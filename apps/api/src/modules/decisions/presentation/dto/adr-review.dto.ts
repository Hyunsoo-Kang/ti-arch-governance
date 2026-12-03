import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { ArrayMinSize, IsArray, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator'

export class AdrRequestReviewDto {
  @ApiProperty({ type: [String], minItems: 1 })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('all', { each: true })
  reviewerIds: string[]

  @ApiPropertyOptional({ maxLength: 2000, description: '기준선 어긋남이 있으면 필수(10자 이상)' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  exceptionReason?: string
}

export class ReturnProposalDto {
  @ApiProperty({ minLength: 10, maxLength: 2000 })
  @IsString()
  @MaxLength(2000)
  reason: string
}

export class AdrClearNeedsReviewDto {
  @ApiProperty({ minLength: 10, maxLength: 2000 })
  @IsString()
  @MaxLength(2000)
  reason: string
}

export class AdrDeprecationDto {
  @ApiProperty({ minLength: 10, maxLength: 2000 })
  @IsString()
  @MaxLength(2000)
  reason: string

  @ApiPropertyOptional({ pattern: '^ADR-[0-9]{4,}$', description: '대체 ADR' })
  @IsOptional()
  @Matches(/^ADR-\d{4,}$/)
  replacementCode?: string

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  reviewerIds?: string[]
}
