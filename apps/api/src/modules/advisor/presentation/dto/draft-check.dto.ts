import { ApiProperty } from '@nestjs/swagger'
import { IsIn } from 'class-validator'

export class FindingCitationDto {
  @ApiProperty() ref: string
  @ApiProperty({ enum: ['verified', 'superseded'] }) verdict: string
  @ApiProperty({ type: String, nullable: true }) title: string | null
}

export class DraftFindingDto {
  @ApiProperty() seq: number
  @ApiProperty({
    enum: ['baseline_conflict', 'missing_ground', 'weak_answer', 'design_mismatch', 'weak_alternatives'],
  })
  category: string
  @ApiProperty({ enum: ['system', 'ai'] }) source: string
  @ApiProperty() location: string
  @ApiProperty() message: string
  @ApiProperty({ type: [FindingCitationDto] }) citations: FindingCitationDto[]
  @ApiProperty({ type: String, nullable: true }) suggestedGround: string | null
  @ApiProperty({ enum: ['open', 'applied', 'dismissed'] }) resolution: string
}

export class ResolveFindingDto {
  @ApiProperty({ enum: ['dismissed', 'open'] }) @IsIn(['dismissed', 'open']) resolution: 'dismissed' | 'open'
}

export class LastCheckDto {
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) requestId: string | null
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) checkedAt: string | null
  @ApiProperty() openFindings: number
}
