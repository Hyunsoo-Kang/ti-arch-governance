import { REASON_MAX, REASON_MIN } from '@tig/rules'
import { ApiProperty } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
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
import { CmpReadinessItemDto, ReasonInputDto, ScoreDto } from './common.dto.js'

export class ReturnSelfCheckDto extends ReasonInputDto {}

export class RequirementDto {
  @ApiProperty() key: string
  @ApiProperty() label: string
  @ApiProperty({ enum: ARCHITECT_AREAS }) area: string
  @ApiProperty({ type: [String] }) divisions: string[]
}

export class AssessmentReadinessDto {
  @ApiProperty({ type: [CmpReadinessItemDto] }) problems: CmpReadinessItemDto[]
  @ApiProperty({ type: [CmpReadinessItemDto] }) warnings: CmpReadinessItemDto[]
  @ApiProperty({ type: ScoreDto }) score: ScoreDto
  @ApiProperty({ type: [RequirementDto] }) requirements: RequirementDto[]
}

export class CmpStageCandidatesDto {
  @ApiProperty() order: number
  @ApiProperty() name: string
  @ApiProperty({ type: String, enum: ARCHITECT_AREAS, nullable: true }) area: string | null
  @ApiProperty({ type: [UserRefDto] }) candidates: UserRefDto[]
}

export class CmpStageAssignmentDto {
  @ApiProperty() @IsInt() @Min(1) order: number
  @ApiProperty({ format: 'uuid' }) @IsUUID() userId: string
}

export class CmpRequestStagesDto {
  @ApiProperty({ type: [CmpStageAssignmentDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => CmpStageAssignmentDto)
  stages: CmpStageAssignmentDto[]
}

export class CmpReplaceReviewerDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() userId: string
}

export class CmpDecideDto extends DecideDto {}

export class ReviewCompletionInputDto {
  @ApiProperty() @IsInt() @Min(1) versionNo: number
  @ApiProperty({ minLength: REASON_MIN, maxLength: REASON_MAX })
  @IsString()
  @MinLength(REASON_MIN)
  @MaxLength(REASON_MAX)
  comment: string
}

export class RevisedDto {
  @ApiProperty() versionNo: number
  @ApiProperty() created: boolean
}
