import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  ValidateNested,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  ValidateIf,
} from 'class-validator'
import { DIVISION_CODES } from '../../../../shared/authz/index.js'
import { PROJECT_GATE_PLAN_MAX, PROJECT_PHASES } from '../../domain/project.js'
import { PageLimit, PageNumber } from '../../../../shared/http/pagination.js'
import { ISO_DAY } from '../../../../shared/time/date.js'
import { ClientRefDto } from './client.dto.js'

const STATUSES = ['active', 'closed'] as const

export class ProjectRefDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ example: 'NGB' }) code: string
  @ApiProperty({ example: '차세대 정산' }) name: string
  @ApiProperty({ enum: DIVISION_CODES, enumName: 'DivisionCode' }) division: string
  @ApiProperty({ enum: STATUSES, enumName: 'ProjectStatus' }) status: string
}

export class ProjectSystemDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty({ enum: DIVISION_CODES, enumName: 'DivisionCode' }) division: string
}

export class ProjectMemberDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty() active: boolean
}

export class ProjectGatePlanDto {
  @ApiProperty({ format: 'uuid' }) gateId: string
  @ApiProperty() gateName: string
  @ApiProperty({ format: 'date' }) dueOn: string
}

export class ProjectDto extends ProjectRefDto {
  @ApiProperty() divisionName: string
  @ApiProperty({ type: ClientRefDto, nullable: true, description: '053 고객사. 사내 프로젝트는 null' })
  client: ClientRefDto | null
  @ApiProperty({ type: String, nullable: true }) description: string | null
  @ApiProperty({ type: String, format: 'date', nullable: true }) startsOn: string | null
  @ApiProperty({ type: String, format: 'date', nullable: true }) endsOn: string | null
  @ApiProperty({ enum: PROJECT_PHASES, enumName: 'ProjectPhase', description: '012 단계' }) phase: string
  @ApiProperty({ type: ProjectMemberDto, nullable: true }) leadArchitect: ProjectMemberDto | null
  @ApiProperty({ type: ProjectMemberDto, nullable: true }) pm: ProjectMemberDto | null
  @ApiProperty({ type: [ProjectGatePlanDto], description: '게이트별 계획 기한(게이트 순서)' })
  gatePlan: ProjectGatePlanDto[]
  @ApiProperty({ type: [ProjectSystemDto] }) systems: ProjectSystemDto[]
  @ApiProperty({ description: '수정 시 If-Match' }) etag: string
}

export class ProjectQueryDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @Length(0, 100)
  q?: string

  @ApiPropertyOptional({ enum: DIVISION_CODES, enumName: 'DivisionCode' })
  @IsOptional()
  @IsIn(DIVISION_CODES)
  division?: (typeof DIVISION_CODES)[number]

  @ApiPropertyOptional({ format: 'uuid', description: '053 이 고객사의 프로젝트만' })
  @IsOptional()
  @IsUUID()
  clientId?: string

  @ApiPropertyOptional({ enum: STATUSES, enumName: 'ProjectStatus' })
  @IsOptional()
  @IsIn(STATUSES)
  status?: (typeof STATUSES)[number]

  @PageNumber()
  page?: number

  @PageLimit()
  limit?: number
}

export class ProjectGatePlanInputDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  gateId: string

  @ApiProperty({ format: 'date' })
  @Matches(ISO_DAY)
  dueOn: string
}

class ProjectFieldsDto {
  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    type: String,
    description: '053 고객사(프로젝트 부문의 고객사). null이면 사내 프로젝트',
  })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  clientId?: string | null

  @ApiPropertyOptional({ enum: PROJECT_PHASES, enumName: 'ProjectPhase' })
  @IsOptional()
  @IsIn(PROJECT_PHASES)
  phase?: (typeof PROJECT_PHASES)[number]

  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String, description: '리드 아키텍트' })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  leadArchitectId?: string | null

  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String, description: 'PM' })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  pmId?: string | null

  @ApiPropertyOptional({
    type: [ProjectGatePlanInputDto],
    maxItems: PROJECT_GATE_PLAN_MAX,
    description: '게이트별 계획 기한. 주면 통째로 바꾼다',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(PROJECT_GATE_PLAN_MAX)
  @ValidateNested({ each: true })
  @Type(() => ProjectGatePlanInputDto)
  gatePlan?: ProjectGatePlanInputDto[]

  @ApiPropertyOptional({ maxLength: 500, nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @Length(0, 500)
  description?: string | null

  @ApiPropertyOptional({ format: 'date', nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Matches(ISO_DAY)
  startsOn?: string | null

  @ApiPropertyOptional({ format: 'date', nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Matches(ISO_DAY)
  endsOn?: string | null

  @ApiPropertyOptional({ enum: STATUSES, enumName: 'ProjectStatus' })
  @IsOptional()
  @IsIn(STATUSES)
  status?: (typeof STATUSES)[number]

  @ApiPropertyOptional({ type: [String], format: 'uuid', maxItems: 50 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('all', { each: true })
  systemIds?: string[]
}

export class CreateProjectDto extends ProjectFieldsDto {
  @ApiProperty({ enum: DIVISION_CODES, enumName: 'DivisionCode' })
  @IsIn(DIVISION_CODES)
  divisionCode: (typeof DIVISION_CODES)[number]

  @ApiProperty({ pattern: '^[A-Z0-9][A-Z0-9-]{1,19}$' })
  @IsString()
  @Length(2, 20)
  code: string

  @ApiProperty({ maxLength: 80 })
  @IsString()
  @Length(1, 80)
  name: string
}

export class UpdateProjectDto extends ProjectFieldsDto {
  @ApiPropertyOptional({ pattern: '^[A-Z0-9][A-Z0-9-]{1,19}$' })
  @IsOptional()
  @IsString()
  @Length(2, 20)
  code?: string

  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptional()
  @IsString()
  @Length(1, 80)
  name?: string
}
