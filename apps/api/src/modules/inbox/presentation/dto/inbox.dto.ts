import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator'
import { DIVISION_CODES, type DivisionCode } from '../../../../shared/authz/index.js'

const toBool = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value

class PageQuery {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  cursor?: string

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number
}

export class WorkItemsQueryDto extends PageQuery {
  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  done?: boolean

  @ApiPropertyOptional({
    enum: DIVISION_CODES,
    enumName: 'DivisionCode',
    description: '원천 산출물의 사업부문',
  })
  @IsOptional()
  @IsIn(DIVISION_CODES)
  divisionCode?: DivisionCode
}

export class NotificationsQueryDto extends PageQuery {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  unread?: boolean
}

export class MarkReadDto {
  @ApiPropertyOptional({ type: [String], format: 'uuid', maxItems: 100 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('all', { each: true })
  ids?: string[]

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  all?: boolean
}

export class WorkItemDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ example: 'needs_review' }) kind: string
  @ApiProperty() reason: string
  @ApiProperty({ type: String, nullable: true, description: '원천 산출물 인용' }) source: string | null
  @ApiProperty({ type: String, nullable: true, description: '앱 내부 이동 경로' }) link: string | null
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) dueAt: string | null
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) doneAt: string | null
  @ApiProperty({ format: 'date-time' }) createdAt: string
}

export class WorkItemPageDto {
  @ApiProperty({ type: [WorkItemDto] }) items: WorkItemDto[]
  @ApiProperty({ type: String, nullable: true }) nextCursor: string | null
}

export class NotificationDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() kind: string
  @ApiProperty() title: string
  @ApiProperty() link: string
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) readAt: string | null
  @ApiProperty({ format: 'date-time' }) createdAt: string
}

export class NotificationPageDto {
  @ApiProperty({ type: [NotificationDto] }) items: NotificationDto[]
  @ApiProperty() unreadCount: number
  @ApiProperty({ type: String, nullable: true }) nextCursor: string | null
}
