import { ITEM_BODY_MAX, REASON_MAX, TITLE_MAX } from '@tig/rules'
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
  ValidateNested,
} from 'class-validator'
import { UserRefDto } from '../../../artifacts/index.js'
import { FINDING_ACTIONS, FINDING_STATUSES } from '../../domain/finding.js'
import { RESULTS, SEVERITIES } from '../../domain/result.js'
import { CitationDto, GroundRefDto, ReviewLinkDto } from './ground.dto.js'
import { ISO_DAY } from '../../../../shared/time/date.js'

export class FindingInputDto {
  @ApiProperty({ maxLength: TITLE_MAX }) @IsString() @MaxLength(TITLE_MAX) title: string
  @ApiPropertyOptional({ maxLength: ITEM_BODY_MAX })
  @IsOptional()
  @IsString()
  @MaxLength(ITEM_BODY_MAX)
  body?: string
  @ApiProperty({ enum: SEVERITIES }) @IsIn(SEVERITIES) severity: (typeof SEVERITIES)[number]

  @ApiPropertyOptional({ type: [GroundRefDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => GroundRefDto)
  grounds?: GroundRefDto[]

  @ApiPropertyOptional({ type: [Number] })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  checklistItemNos?: number[]

  @ApiProperty({ format: 'uuid' }) @IsUUID() assigneeId: string

  @ApiPropertyOptional({ type: String, nullable: true, format: 'date' })
  @IsOptional()
  @Matches(ISO_DAY)
  dueOn?: string | null
}

export class UpdateFindingDto {
  @ApiPropertyOptional({ maxLength: TITLE_MAX })
  @IsOptional()
  @IsString()
  @MaxLength(TITLE_MAX)
  title?: string
  @ApiPropertyOptional({ maxLength: ITEM_BODY_MAX })
  @IsOptional()
  @IsString()
  @MaxLength(ITEM_BODY_MAX)
  body?: string
  @ApiPropertyOptional({ enum: SEVERITIES })
  @IsOptional()
  @IsIn(SEVERITIES)
  severity?: (typeof SEVERITIES)[number]

  @ApiPropertyOptional({ type: [GroundRefDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => GroundRefDto)
  grounds?: GroundRefDto[]

  @ApiPropertyOptional({ type: [Number] })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  checklistItemNos?: number[]

  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() assigneeId?: string

  @ApiPropertyOptional({ type: String, nullable: true, format: 'date' })
  @IsOptional()
  @Matches(ISO_DAY)
  dueOn?: string | null
}

export class FindingTransitionDto {
  @ApiProperty({ enum: FINDING_ACTIONS }) @IsIn(FINDING_ACTIONS) action: (typeof FINDING_ACTIONS)[number]

  @ApiPropertyOptional({ maxLength: REASON_MAX, description: '조치함 10자 이상, 다시 열기·수용 사유 필수' })
  @IsOptional()
  @IsString()
  @MaxLength(REASON_MAX)
  note?: string

  @ApiPropertyOptional({ type: [ReviewLinkDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => ReviewLinkDto)
  evidence?: ReviewLinkDto[]
}

export class FindingEventDto {
  @ApiProperty() kind: string
  @ApiProperty({ type: UserRefDto }) actor: UserRefDto
  @ApiProperty({ type: String, nullable: true }) note: string | null
  @ApiProperty({ type: [ReviewLinkDto] }) evidence: ReviewLinkDto[]
  @ApiProperty({ format: 'date-time' }) at: string
}

export class FindingDto {
  @ApiProperty() no: number
  @ApiProperty() title: string
  @ApiProperty() body: string
  @ApiProperty({ enum: SEVERITIES }) severity: (typeof SEVERITIES)[number]
  @ApiProperty({ enum: FINDING_STATUSES }) status: (typeof FINDING_STATUSES)[number]
  @ApiProperty({ type: [CitationDto] }) grounds: CitationDto[]
  @ApiProperty({ type: [Number] }) checklistItemNos: number[]
  @ApiProperty({ type: UserRefDto }) assignee: UserRefDto
  @ApiProperty({ type: String, nullable: true, format: 'date' }) dueOn: string | null
  @ApiProperty() overdue: boolean
  @ApiProperty({ type: UserRefDto }) createdBy: UserRefDto
  @ApiProperty({ format: 'date-time' }) createdAt: string
  @ApiProperty({ type: [FindingEventDto] }) events: FindingEventDto[]
  @ApiPropertyOptional({ enum: RESULTS, nullable: true, description: '전이 응답: 자동 통과 반영' })
  reviewResult?: (typeof RESULTS)[number] | null
}
