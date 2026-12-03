import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator'

const MONTH = /^\d{4}-\d{2}(-\d{2})?$/

export class CycleDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ format: 'uuid' }) systemId: string
  @ApiProperty() name: string
  @ApiPropertyOptional({ description: '병합으로 이름이 겹치면 "이름 (원래 시스템)"' }) label?: string
  @ApiProperty({ type: String, nullable: true, format: 'date' }) startsOn: string | null
  @ApiProperty({ type: String, nullable: true, format: 'date' }) endsOn: string | null
  @ApiProperty({ enum: ['open', 'closed'] }) status: 'open' | 'closed'
}

export class NewCycleDto {
  @ApiProperty({ maxLength: 60 }) @IsString() @MinLength(1) @MaxLength(60) name: string

  @ApiPropertyOptional({ description: '연-월(YYYY-MM)' })
  @IsOptional()
  @Matches(MONTH)
  startsOn?: string

  @ApiPropertyOptional({ description: '연-월(YYYY-MM)' })
  @IsOptional()
  @Matches(MONTH)
  endsOn?: string
}

export class UpdateCycleDto {
  @ApiPropertyOptional({ maxLength: 60 }) @IsOptional() @IsString() @MaxLength(60) name?: string

  @ApiPropertyOptional({ type: String, nullable: true, description: '연-월(YYYY-MM)' })
  @IsOptional()
  @Matches(MONTH)
  startsOn?: string | null
  @ApiPropertyOptional({ type: String, nullable: true, description: '연-월(YYYY-MM)' })
  @IsOptional()
  @Matches(MONTH)
  endsOn?: string | null
  @ApiPropertyOptional({ enum: ['open', 'closed'] }) @IsOptional() @IsIn(['open', 'closed']) status?:
    'open' | 'closed'
}
