import { REASON_MAX, REASON_MIN } from '@tig/rules'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { ArrayMinSize, IsArray, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator'

export class AdrRequestReviewDto {
  @ApiProperty({ type: [String], minItems: 1 })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('all', { each: true })
  reviewerIds: string[]

  @ApiPropertyOptional({ maxLength: REASON_MAX, description: '기준선 어긋남이 있으면 필수(10자 이상)' })
  @IsOptional()
  @IsString()
  @MaxLength(REASON_MAX)
  exceptionReason?: string
}

export class ReturnProposalDto {
  @ApiProperty({ minLength: REASON_MIN, maxLength: REASON_MAX })
  @IsString()
  @MaxLength(REASON_MAX)
  reason: string
}

export class AdrClearNeedsReviewDto {
  @ApiProperty({ minLength: REASON_MIN, maxLength: REASON_MAX })
  @IsString()
  @MaxLength(REASON_MAX)
  reason: string
}

export class AdrDeprecationDto {
  @ApiProperty({ minLength: REASON_MIN, maxLength: REASON_MAX })
  @IsString()
  @MaxLength(REASON_MAX)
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
