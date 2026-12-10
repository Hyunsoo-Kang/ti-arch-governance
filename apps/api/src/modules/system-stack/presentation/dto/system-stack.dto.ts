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
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator'
import { TechIntelDto } from '../../../tech-intel/index.js'
import { SERVER_ENVIRONMENTS, SERVER_ROLES, STACK_LIMITS } from '../../domain/stack.js'
import { LEVELS } from '../../../baselines/index.js'
import { TransitionDto } from './client-solution.dto.js'

export class StackTechnologyDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ example: 'JEUS' }) name: string
  @ApiProperty({ example: 'WAS·런타임', description: '기본 소분류 이름' }) category: string
}

export class StackBaselineDto {
  @ApiProperty({ enum: LEVELS, enumName: 'BaselineLevel' }) level: string
  @ApiProperty({ example: 'BSL-TA-0001@v1 #4' }) citation: string
  @ApiProperty({ example: '클라우드·데이터 공통 기준선' }) baseline: string
  @ApiProperty({ example: '12 이하' }) versionLabel: string
  @ApiProperty({ type: String, nullable: true, example: '2027-06-30' }) sunsetOn: string | null
  @ApiProperty() sunsetPassed: boolean
  @ApiProperty() description: string
}

export class StackComponentDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ type: StackTechnologyDto }) technology: StackTechnologyDto
  @ApiProperty({ example: '8.5.4' }) version: string
  @ApiProperty({ type: String, nullable: true }) note: string | null
  @ApiProperty({
    type: TechIntelDto,
    nullable: true,
    description: '이 버전의 지원 종료·취약점(출처가 없으면 null)',
  })
  intel: TechIntelDto | null
  @ApiProperty({
    type: StackBaselineDto,
    nullable: true,
    description: '시스템 부문에서 이 설치 버전을 덮는 기준선 항목(없으면 null)',
  })
  baseline: StackBaselineDto | null
  @ApiProperty({ description: '시스템 부문 기준선이 이 설치 버전을 금지·퇴출 예정으로 둠' })
  violation: boolean
  @ApiProperty({
    description: '기준선 위반이거나 지원 종료·종료 임박이거나 알려진 취약점이 있음(경고 표시 대상)',
  })
  flagged: boolean
}

export class StackServerDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ enum: SERVER_ROLES, enumName: 'ServerRole' }) role: string
  @ApiProperty({ enum: SERVER_ENVIRONMENTS, enumName: 'ServerEnvironment' }) environment: string
  @ApiProperty({ example: 'AP 서버' }) name: string
  @ApiProperty() count: number
  @ApiProperty({ type: Number, nullable: true }) cpuCores: number | null
  @ApiProperty({ type: Number, nullable: true }) memoryGb: number | null
  @ApiProperty({ type: [StackComponentDto] }) components: StackComponentDto[]
}

export class StackSystemDivisionDto {
  @ApiProperty() code: string
  @ApiProperty() name: string
}

export class StackSystemDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty({ type: StackSystemDivisionDto }) division: StackSystemDivisionDto
  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: '053 고객사' }) clientId:
    string | null
}

export class SystemStackDto {
  @ApiProperty({ type: StackSystemDto }) system: StackSystemDto
  @ApiProperty({
    type: TransitionDto,
    nullable: true,
    description: '064 고객사 솔루션 제약으로 계산한 전환 가능 범위(고객사·솔루션이 없으면 null)',
  })
  transition: TransitionDto | null
  @ApiProperty({ description: '고칠 때 그대로 돌려준다(동시 수정 막기)' }) version: number
  @ApiProperty({ type: String, nullable: true, format: 'date-time' }) updatedAt: string | null
  @ApiProperty({ description: '이 사용자가 고칠 수 있음' }) canEdit: boolean
  @ApiProperty({ type: [StackServerDto] }) servers: StackServerDto[]
}

export class StackComponentInputDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() technologyId: string

  @ApiProperty({ example: '8.5.4', description: '설치된 정확한 버전' })
  @IsString()
  @MaxLength(STACK_LIMITS.version + 10)
  version: string

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @MaxLength(STACK_LIMITS.note + 10)
  note?: string | null
}

export class StackServerInputDto {
  @ApiProperty({ enum: SERVER_ROLES, enumName: 'ServerRole' })
  @IsIn(SERVER_ROLES)
  role: (typeof SERVER_ROLES)[number]

  @ApiProperty({ enum: SERVER_ENVIRONMENTS, enumName: 'ServerEnvironment' })
  @IsIn(SERVER_ENVIRONMENTS)
  environment: (typeof SERVER_ENVIRONMENTS)[number]

  @ApiProperty({ example: 'AP 서버' }) @IsString() @MaxLength(STACK_LIMITS.name + 10) name: string

  @ApiProperty({ minimum: 1, maximum: 999 }) @IsInt() @Min(1) @Max(999) count: number

  @ApiPropertyOptional({ type: Number, nullable: true, minimum: 1, maximum: 1024 })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(1)
  @Max(1024)
  cpuCores?: number | null

  @ApiPropertyOptional({ type: Number, nullable: true, minimum: 1, maximum: 65536 })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsInt()
  @Min(1)
  @Max(65536)
  memoryGb?: number | null

  @ApiProperty({ type: [StackComponentInputDto] })
  @IsArray()
  @ArrayMaxSize(STACK_LIMITS.components)
  @ValidateNested({ each: true })
  @Type(() => StackComponentInputDto)
  components: StackComponentInputDto[]
}

export class SaveSystemStackDto {
  @ApiProperty({ description: '읽을 때 받은 version' }) @IsInt() @Min(0) version: number

  @ApiProperty({ type: [StackServerInputDto] })
  @IsArray()
  @ArrayMaxSize(STACK_LIMITS.servers)
  @ValidateNested({ each: true })
  @Type(() => StackServerInputDto)
  servers: StackServerInputDto[]
}
