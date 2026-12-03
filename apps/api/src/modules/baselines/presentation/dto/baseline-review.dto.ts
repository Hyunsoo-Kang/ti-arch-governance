import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { ArrayMaxSize, IsArray, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'

export class BaselineDeprecationDto {
  @ApiProperty({ minLength: 10, maxLength: 2000 })
  @IsString()
  @MaxLength(2000)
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
  @ApiProperty({ minLength: 10, maxLength: 2000 })
  @IsString()
  @MaxLength(2000)
  reason: string
}
