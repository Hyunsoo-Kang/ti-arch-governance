import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import { IsDate, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator'

export class AuditActorDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty({ description: 'false면 "비활성 사용자"로 표시' }) active: boolean
}

export class AuditEntryDto {
  @ApiProperty() id: string
  @ApiProperty({ format: 'date-time' }) occurredAt: string
  @ApiProperty({ type: AuditActorDto, nullable: true }) actor: AuditActorDto | null
  @ApiProperty({ type: String, nullable: true }) actorEmail: string | null
  @ApiProperty({ example: 'role.granted' }) action: string
  @ApiProperty({ example: 'user' }) targetType: string
  @ApiProperty({ type: String, nullable: true }) targetId: string | null
  @ApiProperty({ type: Object, nullable: true }) before: unknown
  @ApiProperty({ type: Object, nullable: true }) after: unknown
  @ApiProperty() traceId: string
}

export class AuditPageDto {
  @ApiProperty({ type: [AuditEntryDto] }) items: AuditEntryDto[]
  @ApiProperty({ type: String, nullable: true }) nextCursor: string | null
}

export class ListAuditQueryDto {
  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  from?: Date

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  to?: Date

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  actorId?: string

  @ApiPropertyOptional({ maxLength: 100, description: '행위자 이름·이메일 부분 일치' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  actor?: string

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  targetType?: string

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  targetId?: string

  @ApiPropertyOptional({ maxLength: 50, description: '예: role. 또는 auth.login' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  actionPrefix?: string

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
