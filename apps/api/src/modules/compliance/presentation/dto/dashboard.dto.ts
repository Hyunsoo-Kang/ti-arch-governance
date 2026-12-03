import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import { IsIn, IsInt, IsOptional, IsString, Matches, Min } from 'class-validator'
import { ISO_DAY } from '../../../../shared/time/date.js'
import { ActionRowDto } from './action.dto.js'
import { ExportStampDto } from './assessment-list.dto.js'
import { AssessmentProgressDto, ExceptionRowDto, ProgressSystemDto } from './assessment.dto.js'
import { CampaignDto } from './campaign.dto.js'

export class GradeCountsDto {
  @ApiProperty() compliant: number
  @ApiProperty() partial: number
  @ApiProperty() noncompliant: number
  @ApiProperty() none: number
}

export class DivisionSummaryDto {
  @ApiProperty() division: string
  @ApiProperty({ type: 'object', additionalProperties: { type: 'integer' } }) progress: Record<string, number>
  @ApiProperty({ type: GradeCountsDto }) grades: GradeCountsDto
  @ApiProperty({ type: Number, nullable: true }) averageRate: number | null
}

export class TopGroundDto {
  @ApiProperty() code: string
  @ApiProperty({ type: Number, nullable: true }) itemNo: number | null
  @ApiProperty() label: string
  @ApiProperty({ type: String, nullable: true }) title: string | null
  @ApiProperty() count: number
}

export class DashboardDto {
  @ApiProperty({ type: 'object', additionalProperties: { type: 'integer' } }) progress: Record<string, number>
  @ApiProperty() total: number
  @ApiProperty() incompleteAtClose: number
  @ApiProperty({ type: GradeCountsDto }) grades: GradeCountsDto
  @ApiProperty({ type: Number, nullable: true }) averageRate: number | null
  @ApiProperty({ type: [DivisionSummaryDto] }) byDivision: DivisionSummaryDto[]
  @ApiProperty({ type: [TopGroundDto] }) topGrounds: TopGroundDto[]
  @ApiProperty({ type: [ExceptionRowDto] }) expiringExceptions: ExceptionRowDto[]
  @ApiProperty({ type: [ActionRowDto] }) overdueActions: ActionRowDto[]
}

export class DashboardQueryDto {
  @ApiPropertyOptional({ description: 'uuid 또는 adhoc(수시)' })
  @IsOptional()
  @Matches(/^(adhoc|[0-9a-f-]{36})$/)
  campaignId?: string
  @ApiPropertyOptional({ format: 'date' }) @IsOptional() @IsString() @Matches(ISO_DAY) from?: string
  @ApiPropertyOptional({ format: 'date' }) @IsOptional() @IsString() @Matches(ISO_DAY) to?: string
  @ApiPropertyOptional() @IsOptional() @IsString() division?: string
}

export class GroundJudgmentsQueryDto {
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) itemNo?: number
  @ApiPropertyOptional({ enum: ['noncompliant', 'exception'] })
  @IsOptional()
  @IsIn(['noncompliant', 'exception'])
  value?: 'noncompliant' | 'exception'
}

export class GroundJudgmentDto {
  @ApiProperty({ type: AssessmentProgressDto }) assessment: AssessmentProgressDto
  @ApiProperty() itemKey: string
  @ApiProperty({ enum: ['noncompliant', 'exception'] }) value: string
  @ApiProperty() groundVersionNo: number
}

export class GroundJudgmentsDto {
  @ApiProperty() noncompliant: number
  @ApiProperty() exception: number
  @ApiProperty({ type: [GroundJudgmentDto] }) items: GroundJudgmentDto[]
}

export class SystemComplianceDto {
  @ApiProperty({ type: ProgressSystemDto }) system: ProgressSystemDto
  @ApiProperty({ type: [AssessmentProgressDto] }) trend: AssessmentProgressDto[]
  @ApiProperty({ type: [AssessmentProgressDto], description: '진행 중(미승인) 평가' })
  inProgress: AssessmentProgressDto[]
  @ApiProperty({ type: [ExceptionRowDto] }) exceptions: ExceptionRowDto[]
  @ApiProperty({ type: [ActionRowDto] }) actions: ActionRowDto[]
}

export class CampaignSummaryDto {
  @ApiProperty({ type: CampaignDto }) campaign: CampaignDto
  @ApiProperty({ type: [DivisionSummaryDto] }) divisions: DivisionSummaryDto[]
  @ApiProperty({ type: [AssessmentProgressDto] }) rows: AssessmentProgressDto[]
  @ApiProperty({ type: ExportStampDto }) stamp: ExportStampDto
}
