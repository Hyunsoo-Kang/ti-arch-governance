import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
} from 'class-validator'
import { PageLimit, PageNumber } from '../../../../shared/http/pagination.js'
import { UserRefDto } from '../../../artifacts/index.js'
import { GRADES } from '../../domain/score.js'
import { ASSESSMENT_STAGES } from '../../domain/stage.js'
import { toBool } from '../../../../shared/http/query-transforms.js'
import { ISO_DAY } from '../../../../shared/time/date.js'
import { AssessmentProgressDto } from './assessment.dto.js'
import { ScoreDto } from './common.dto.js'

export class ListAssessmentsQueryDto {
  @ApiPropertyOptional({ description: 'uuid 또는 adhoc(수시)' }) @IsOptional() @IsString() campaignId?: string
  @ApiPropertyOptional() @IsOptional() @IsString() division?: string
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() systemId?: string
  @ApiPropertyOptional({ enum: ASSESSMENT_STAGES }) @IsOptional() @IsIn(ASSESSMENT_STAGES) stage?: string
  @ApiPropertyOptional({ enum: [...GRADES, 'none'] }) @IsOptional() @IsIn([...GRADES, 'none']) grade?: string
  @ApiPropertyOptional() @IsOptional() @Transform(toBool) @IsBoolean() needsReview?: boolean
  @ApiPropertyOptional() @IsOptional() @Transform(toBool) @IsBoolean() openActions?: boolean
  @ApiPropertyOptional() @IsOptional() @Transform(toBool) @IsBoolean() overdue?: boolean
  @ApiPropertyOptional({ description: '기한 지난 시정 조치가 있는 평가' })
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  overdueActions?: boolean
  @ApiPropertyOptional({ format: 'date', description: '만든 날짜 시작(수시 기간)' })
  @IsOptional()
  @IsString()
  @Matches(ISO_DAY)
  from?: string
  @ApiPropertyOptional({ format: 'date' }) @IsOptional() @IsString() @Matches(ISO_DAY) to?: string
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(40) groundCode?: string
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) groundItemNo?: number
  @ApiPropertyOptional({ maxLength: 100 }) @IsOptional() @IsString() @MaxLength(100) q?: string
  @PageNumber()
  page?: number
  @PageLimit()
  limit?: number
}

export class AssessmentListItemDto extends AssessmentProgressDto {
  @ApiProperty({ description: '전체 내용을 볼 수 있는지(영업이면 false)' }) full: boolean
}

export class AssessmentPageDto {
  @ApiProperty({ type: [AssessmentListItemDto] }) items: AssessmentListItemDto[]
  @ApiProperty() total: number
  @ApiProperty() page: number
  @ApiProperty() limit: number
}

export class CmpCompareQueryDto {
  @ApiProperty() @Type(() => Number) @IsInt() @Min(1) from: number
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) to?: number
  @ApiPropertyOptional({ pattern: '^CMP-\\d{4,}$' })
  @IsOptional()
  @IsString()
  @Matches(/^CMP-\d{4,}$/)
  other?: string
}

export class CompareSideDto {
  @ApiProperty() citation: string
  @ApiProperty({ type: ScoreDto }) score: ScoreDto
}

export class CompareItemDto {
  @ApiProperty() key: string
  @ApiProperty() question: string
  @ApiProperty({ type: String, nullable: true }) before: string | null
  @ApiProperty({ type: String, nullable: true }) after: string | null
  @ApiProperty({ enum: ['same', 'changed', 'added', 'removed'] }) change: string
}

export class CompareTechnologiesDto {
  @ApiProperty({ type: [String] }) added: string[]
  @ApiProperty({ type: [String] }) removed: string[]
}

export class AssessmentCompareDto {
  @ApiProperty({ type: CompareSideDto }) from: CompareSideDto
  @ApiProperty({ type: CompareSideDto }) to: CompareSideDto
  @ApiProperty({ type: [CompareItemDto] }) items: CompareItemDto[]
  @ApiProperty({ type: CompareTechnologiesDto }) technologies: CompareTechnologiesDto
}

export class ExportQueryDto {
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) versionNo?: number
}

export class ExportStampDto {
  @ApiProperty({ type: UserRefDto }) exportedBy: UserRefDto
  @ApiProperty({ format: 'date-time' }) exportedAt: string
  @ApiProperty() watermark: string
}
