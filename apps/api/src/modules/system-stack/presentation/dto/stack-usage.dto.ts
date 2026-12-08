import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsIn, IsOptional } from 'class-validator'
import { DIVISION_CODES } from '../../../../shared/authz/index.js'
import { StackBaselineDto } from './system-stack.dto.js'

const SYSTEM_DIVISIONS = DIVISION_CODES.filter((c) => c !== 'COMMON')

export class StackUsageQueryDto {
  @ApiPropertyOptional({ enum: SYSTEM_DIVISIONS, description: '이 부문의 시스템만' })
  @IsOptional()
  @IsIn(SYSTEM_DIVISIONS)
  division?: string
}

export class UsageDivisionDto {
  @ApiProperty() code: string
  @ApiProperty() name: string
}

export class UsageSystemDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty({ type: UsageDivisionDto }) division: UsageDivisionDto
}

export class UsageEolDto {
  @ApiProperty({ example: '11' }) cycle: string
  @ApiProperty({ type: String, nullable: true, format: 'date' }) eolFrom: string | null
  @ApiProperty({ enum: ['supported', 'soon', 'eol', 'unknown'] }) state: string
}

export class UsageInstallDto {
  @ApiProperty({ example: '19.21' }) version: string
  @ApiProperty({ type: UsageSystemDto }) system: UsageSystemDto
  @ApiProperty({ description: '이 버전이 깔린 서버 대수' }) servers: number
  @ApiProperty({ type: [String], example: ['prod', 'dev'] }) environments: string[]
  @ApiProperty({
    type: StackBaselineDto,
    nullable: true,
    description: '시스템 부문 기준선에서 이 버전의 수준',
  })
  baseline: StackBaselineDto | null
  @ApiProperty({ type: UsageEolDto, nullable: true }) eol: UsageEolDto | null
  @ApiProperty({ description: '알려진 취약점 수' }) vulnerabilities: number
  @ApiProperty({ description: '기준선 금지·퇴출 예정' }) violation: boolean
  @ApiProperty({ description: '위반·지원 종료(임박)·취약점 중 하나' }) flagged: boolean
}

export class UsageTechnologyRefDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
}

export class UsageTechnologyDto {
  @ApiProperty({ type: UsageTechnologyRefDto }) technology: UsageTechnologyRefDto
  @ApiProperty({ description: '쓰는 시스템 수' }) systems: number
  @ApiProperty() flagged: boolean
  @ApiProperty({ type: [UsageInstallDto] }) installs: UsageInstallDto[]
}

export class StackUsageDto {
  @ApiProperty({ description: '읽은 시스템 수' }) systems: number
  @ApiProperty({ type: [UsageTechnologyDto], description: '눈에 띄게 할 것 먼저, 쓰는 시스템 많은 순' })
  technologies: UsageTechnologyDto[]
}
