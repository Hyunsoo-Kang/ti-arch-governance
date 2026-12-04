import { REASON_MAX, REVIEW_SUMMARY_MAX, TITLE_MAX } from '@tig/rules'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator'
import { DIVISION_CODES } from '../../../../shared/authz/index.js'
import { PROJECT_KEY } from '../../../../shared/http/project-key.js'
import { VERSION_STATUSES } from '../../../artifacts/index.js'
import { ANSWERS } from '../../domain/rev-body.js'
import { NewCycleDto } from './cycle.dto.js'
import { CitationDto, GroundRefDto, ReviewLinkDto } from './ground.dto.js'
import { ApprovalLineVersionDto, ChecklistVersionDto } from './template.dto.js'

export class CreateReviewDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() systemId: string
  @ApiProperty({ format: 'uuid' }) @IsUUID() gateId: string

  @ApiPropertyOptional({ format: 'uuid', description: '없으면 newCycle 필수' })
  @IsOptional()
  @IsUUID()
  cycleId?: string

  @ApiPropertyOptional({ type: NewCycleDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => NewCycleDto)
  newCycle?: NewCycleDto

  @ApiPropertyOptional({ maxLength: TITLE_MAX })
  @IsOptional()
  @IsString()
  @MaxLength(TITLE_MAX)
  title?: string
  @ApiPropertyOptional({ description: '007 프로젝트 `{부문}/{코드}`' })
  @IsOptional()
  @Matches(PROJECT_KEY)
  projectCode?: string
}

export class CreatedReviewDto {
  @ApiProperty() code: string
}

export class AnswerDto {
  @ApiProperty() @IsInt() @Min(1) itemNo: number

  @ApiProperty({ enum: ANSWERS, nullable: true })
  @IsOptional()
  @IsIn([...ANSWERS, null])
  answer: (typeof ANSWERS)[number] | null

  @ApiProperty({ maxLength: REASON_MAX }) @IsString() @MaxLength(REASON_MAX) note: string

  @ApiProperty({ type: [ReviewLinkDto] })
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => ReviewLinkDto)
  evidence: ReviewLinkDto[]
}

export class SaveReviewDraftDto {
  @ApiProperty({ maxLength: TITLE_MAX }) @IsString() @MaxLength(TITLE_MAX) title: string
  @ApiProperty({ maxLength: REVIEW_SUMMARY_MAX }) @IsString() @MaxLength(REVIEW_SUMMARY_MAX) summary: string

  @ApiProperty({ type: [String], format: 'uuid' })
  @IsArray()
  @ArrayMaxSize(30)
  @IsUUID('all', { each: true })
  technologyIds: string[]

  @ApiProperty({ type: [ReviewLinkDto] })
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => ReviewLinkDto)
  links: ReviewLinkDto[]

  @ApiProperty({ type: [AnswerDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AnswerDto)
  answers: AnswerDto[]

  @ApiProperty({ type: [GroundRefDto] })
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => GroundRefDto)
  grounds: GroundRefDto[]
}

export class RevBodyDto {
  @ApiProperty() summary: string
  @ApiProperty({ type: [String] }) technologyIds: string[]
  @ApiProperty({ type: [ReviewLinkDto] }) links: ReviewLinkDto[]
  @ApiProperty({ type: [AnswerDto] }) answers: AnswerDto[]
  @ApiProperty({ enum: DIVISION_CODES, enumName: 'DivisionCode' }) division: (typeof DIVISION_CODES)[number]
}

export class AnswerSummaryDto {
  @ApiProperty() met: number
  @ApiProperty() unmet: number
  @ApiProperty() na: number
  @ApiProperty() unanswered: number
}

export class ReviewTechnologyRefDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
}

export class ReviewVersionDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty({ enum: VERSION_STATUSES, enumName: 'VersionStatus' })
  status: (typeof VERSION_STATUSES)[number]
  @ApiProperty() title: string
  @ApiProperty({ type: RevBodyDto }) body: RevBodyDto
  @ApiProperty({ type: [CitationDto] }) grounds: CitationDto[]
  @ApiProperty({ type: [ReviewTechnologyRefDto] }) technologies: ReviewTechnologyRefDto[]
  @ApiProperty({ type: ChecklistVersionDto }) checklist: ChecklistVersionDto
  @ApiProperty({ type: ApprovalLineVersionDto }) approvalLine: ApprovalLineVersionDto
  @ApiProperty({ type: AnswerSummaryDto }) answerSummary: AnswerSummaryDto
  @ApiProperty({ type: String, nullable: true, format: 'date-time' }) needsReviewSince: string | null
  @ApiProperty({ type: [String], description: '재검토 이유(인용 근거의 개정·대체·폐기)' })
  needsReviewCauses: string[]
  @ApiProperty() etag: string
  @ApiProperty() editable: boolean
}

export class GroundCandidatesQueryDto {
  @ApiPropertyOptional({ maxLength: 100 }) @IsOptional() @IsString() @MaxLength(100) q?: string
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() systemId?: string
}

export class ReviewGroundCandidateDto {
  @ApiProperty() code: string
  @ApiProperty({ enum: ['PRN', 'BSL', 'ADR'] }) type: 'PRN' | 'BSL' | 'ADR'
  @ApiProperty() versionNo: number
  @ApiProperty() title: string
  @ApiProperty({ description: '이 리뷰 시스템을 대상으로 한 ADR' }) forSystem: boolean
}
