import { REASON_MAX, REASON_MIN } from '@tig/rules'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator'
import { ARCHITECT_AREAS } from '../../../../shared/authz/index.js'
import { UserRefDto } from '../../../artifacts/index.js'
import { DecideDto } from '../../../reviews/index.js'
import { RESULTS } from '../../domain/result.js'

export class ReadinessItemDto {
  @ApiProperty() code: string
  @ApiProperty() message: string
  @ApiPropertyOptional({ type: [Number] }) itemNos?: number[]
}

export class BaselineRefDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
}

export class ReviewConflictDto {
  @ApiProperty({ format: 'uuid' }) technologyId: string
  @ApiProperty() citation: string
  @ApiProperty({ enum: ['prohibited', 'sunset'] }) level: 'prohibited' | 'sunset'
  @ApiProperty() versionLabel: string
  @ApiProperty({ type: BaselineRefDto }) baseline: BaselineRefDto
}

export class ReadinessDto {
  @ApiProperty({ type: [ReadinessItemDto] }) problems: ReadinessItemDto[]
  @ApiProperty({ type: [ReadinessItemDto] }) warnings: ReadinessItemDto[]
  @ApiProperty({ type: [ReviewConflictDto] }) conflicts: ReviewConflictDto[]
}

export class StageCandidatesDto {
  @ApiProperty() order: number
  @ApiProperty() name: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea', nullable: true })
  area: (typeof ARCHITECT_AREAS)[number] | null
  @ApiProperty({ type: [UserRefDto] }) candidates: UserRefDto[]
}

export class StageAssignmentDto {
  @ApiProperty() @IsInt() @Min(1) order: number
  @ApiProperty({ format: 'uuid' }) @IsUUID() userId: string
}

export class RequestStagesDto {
  @ApiProperty({ type: [StageAssignmentDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => StageAssignmentDto)
  stages: StageAssignmentDto[]
}

export class ReplaceStageReviewerDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() userId: string
}

export class ReviewDecideDto extends DecideDto {
  @ApiPropertyOptional({ enum: RESULTS, description: '마지막 단계 승인 시 필수' })
  @IsOptional()
  @IsIn(RESULTS)
  result?: (typeof RESULTS)[number]
}

export class ReasonDto {
  @ApiProperty({ minLength: REASON_MIN, maxLength: REASON_MAX })
  @IsString()
  @MinLength(REASON_MIN)
  @MaxLength(REASON_MAX)
  reason: string
}

export class ReviewCompletionDto {
  @ApiProperty({ minLength: REASON_MIN, maxLength: REASON_MAX })
  @IsString()
  @MinLength(REASON_MIN)
  @MaxLength(REASON_MAX)
  comment: string
  @ApiProperty() @IsInt() @Min(1) versionNo: number
}
