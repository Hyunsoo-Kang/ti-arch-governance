import { ITEM_BODY_MAX, REASON_MAX, TITLE_MAX } from '@tig/rules'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator'
import { UserRefDto } from '../../../artifacts/index.js'
import { ACTION_MOVES, ACTION_STATUSES, type ActionMove } from '../../domain/action.js'
import { ITEM_KEY } from '../../domain/cmp-body.js'
import { ISO_DAY } from '../../../../shared/time/date.js'
import { CmpLinkDto } from './common.dto.js'

export class ActionInputDto {
  @ApiProperty({ maxLength: TITLE_MAX }) @IsString() @MaxLength(TITLE_MAX) title: string
  @ApiPropertyOptional({ maxLength: ITEM_BODY_MAX })
  @IsOptional()
  @IsString()
  @MaxLength(ITEM_BODY_MAX)
  body?: string

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  @Matches(ITEM_KEY, { each: true })
  itemKeys: string[]

  @ApiProperty({ format: 'uuid' }) @IsUUID() assigneeId: string
  @ApiProperty({ format: 'date' }) @IsString() @Matches(ISO_DAY) dueOn: string
}

export class ActionTransitionDto {
  @ApiProperty({ enum: ACTION_MOVES }) @IsIn(ACTION_MOVES) action: ActionMove

  @ApiPropertyOptional({ maxLength: REASON_MAX })
  @IsOptional()
  @IsString()
  @MaxLength(REASON_MAX)
  note?: string

  @ApiPropertyOptional({ type: [CmpLinkDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => CmpLinkDto)
  links?: CmpLinkDto[]
}

export class ActionEventDto {
  @ApiProperty({ enum: ['created', 'updated', 'resolved', 'closed', 'reopened', 'reassigned'] }) kind: string
  @ApiProperty({ type: UserRefDto }) actor: UserRefDto
  @ApiProperty({ type: String, nullable: true }) note: string | null
  @ApiProperty({ type: [CmpLinkDto] }) links: CmpLinkDto[]
  @ApiProperty({ format: 'date-time' }) at: string
}

export class ActionDto {
  @ApiProperty() no: number
  @ApiProperty({ description: 'CMP-0031@v1 A-1 제목' }) citation: string
  @ApiProperty() title: string
  @ApiProperty() body: string
  @ApiProperty({ type: [String] }) itemKeys: string[]
  @ApiProperty({ enum: ACTION_STATUSES }) status: string
  @ApiProperty({ type: UserRefDto }) assignee: UserRefDto
  @ApiProperty({ format: 'date' }) dueOn: string
  @ApiProperty() overdue: boolean
  @ApiProperty({ type: UserRefDto }) createdBy: UserRefDto
  @ApiProperty({ format: 'date-time' }) createdAt: string
  @ApiProperty({ type: [ActionEventDto] }) events: ActionEventDto[]
  @ApiPropertyOptional({ description: '전이 응답에서 평가의 시정 완료' }) actionsDone?: boolean
}

export class ActionRowDto {
  @ApiProperty() assessmentCode: string
  @ApiProperty() no: number
  @ApiProperty({ type: String, nullable: true, description: '영업 응답에는 없음' }) title: string | null
  @ApiProperty({ enum: ACTION_STATUSES }) status: string
  @ApiProperty({ type: UserRefDto, nullable: true }) assignee: UserRefDto | null
  @ApiProperty({ format: 'date' }) dueOn: string
  @ApiProperty() overdue: boolean
}
