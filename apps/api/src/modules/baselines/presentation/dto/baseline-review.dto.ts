import { REASON_MAX, REASON_MIN } from '@tig/rules'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { ArrayMaxSize, IsArray, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'

export class BaselineDeprecationDto {
  @ApiProperty({ minLength: REASON_MIN, maxLength: REASON_MAX })
  @IsString()
  @MaxLength(REASON_MAX)
  reason: string

  @ApiPropertyOptional({ example: 'BSL-TA-0004', description: '대체 기준선(승인된 BSL)' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  replacementCode?: string

  @ApiPropertyOptional({ type: [String], format: 'uuid', maxItems: 10, description: '승인본이 있으면 필수' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID('all', { each: true })
  reviewerIds?: string[]
}

export class ClearNeedsReviewDto {
  @ApiProperty({ minLength: REASON_MIN, maxLength: REASON_MAX })
  @IsString()
  @MaxLength(REASON_MAX)
  reason: string
}
