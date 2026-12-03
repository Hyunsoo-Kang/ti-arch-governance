import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsArray, IsBoolean, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator'
import { GATE_STATES } from '../../domain/gate-state.js'
import { GateRefDto, ReviewProgressDto } from './review-progress.dto.js'

export class GateDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty({ type: String, nullable: true }) description: string | null
  @ApiProperty() sortOrder: number
  @ApiProperty() skippable: boolean
  @ApiProperty() active: boolean
  @ApiProperty({ type: Number, nullable: true }) checklistVersionNo: number | null
  @ApiProperty({ type: Number, nullable: true }) approvalLineVersionNo: number | null
}

export class CreateGateDto {
  @ApiProperty({ maxLength: 40 }) @IsString() @MaxLength(40) name: string

  @ApiPropertyOptional({ type: String, maxLength: 500, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null

  @ApiPropertyOptional() @IsOptional() @IsBoolean() skippable?: boolean
}

export class UpdateGateDto {
  @ApiPropertyOptional({ maxLength: 40 }) @IsOptional() @IsString() @MaxLength(40) name?: string

  @ApiPropertyOptional({ type: String, maxLength: 500, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null

  @ApiPropertyOptional() @IsOptional() @IsBoolean() skippable?: boolean
  @ApiPropertyOptional({ description: 'false면 사용 중지(삭제는 없음)' })
  @IsOptional()
  @IsBoolean()
  active?: boolean
}

export class ReorderGatesDto {
  @ApiProperty({ type: [String], format: 'uuid' })
  @IsArray()
  @IsUUID('all', { each: true })
  gateIds: string[]
}

export class GateStatusDto {
  @ApiProperty({ type: GateRefDto }) gate: GateRefDto
  @ApiProperty({ enum: GATE_STATES }) state: (typeof GATE_STATES)[number]
  @ApiProperty({ type: ReviewProgressDto, nullable: true }) review: ReviewProgressDto | null
}
