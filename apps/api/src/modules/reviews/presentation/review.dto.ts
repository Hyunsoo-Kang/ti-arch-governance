import { REASON_MAX } from '@tig/rules'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator'
import { UserRefDto } from '../../artifacts/index.js'

export class ReviewerDto {
  @ApiProperty({ type: UserRefDto }) user: UserRefDto
  @ApiProperty({ enum: ['pending', 'approved', 'rejected'] }) decision: string
  @ApiProperty({ type: String, nullable: true }) comment: string | null
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) decidedAt: string | null
  @ApiProperty() removed: boolean
  @ApiProperty({ type: [String], description: '이 검토자가 덮는 부문' }) divisionCodes: string[]
}

export class ReviewRequestDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ enum: ['approve', 'deprecate'] }) kind: string
  @ApiProperty({ enum: ['open', 'approved', 'rejected', 'withdrawn'] }) status: string
  @ApiProperty({ type: String, nullable: true }) reason: string | null
  @ApiProperty({ type: String, nullable: true }) replacementCode: string | null
  @ApiProperty({ type: UserRefDto }) requestedBy: UserRefDto
  @ApiProperty({ format: 'date-time' }) requestedAt: string
  @ApiProperty({ type: [ReviewerDto] }) reviewers: ReviewerDto[]
}

export class RequestReviewDto {
  @ApiProperty({ type: [String], format: 'uuid', minItems: 1, maxItems: 10 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @IsUUID('all', { each: true })
  reviewerIds: string[]
}

export class AddReviewersDto {
  @ApiProperty({ type: [String], format: 'uuid', minItems: 1, maxItems: 10 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @IsUUID('all', { each: true })
  userIds: string[]
}

export class DecideDto {
  @ApiProperty({ enum: ['approve', 'reject'] })
  @IsIn(['approve', 'reject'])
  decision: 'approve' | 'reject'

  @ApiPropertyOptional({ maxLength: REASON_MAX, description: 'reject면 10자 이상 필수' })
  @IsOptional()
  @IsString()
  @MaxLength(REASON_MAX)
  comment?: string

  @ApiPropertyOptional({ description: '해결 안 된 댓글이 있어도 승인' })
  @IsOptional()
  @IsBoolean()
  acknowledgeUnresolved?: boolean
}

export class CandidateDto {
  @ApiProperty({ format: 'uuid' }) userId: string
  @ApiProperty() name: string
  @ApiProperty({ type: [String] }) divisionCodes: string[]
  @ApiProperty({
    type: [String],
    description: '이 후보가 채우는 검토자 요건 키(ADR 기준선 예외: 기준선 코드)',
  })
  meets: string[]
}
