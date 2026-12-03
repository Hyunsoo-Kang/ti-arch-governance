import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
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
import { CAMPAIGN_STATUSES, type CampaignStatus } from '../../domain/campaign.js'
import { ISO_DAY } from '../../../../shared/time/date.js'

export class TargetInputDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() systemId: string
  @ApiProperty({ format: 'uuid' }) @IsUUID() assessorId: string

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  selfCheckerId?: string | null
}

export class CampaignInputDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: 60 })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  name?: string

  @ApiPropertyOptional({ format: 'date' }) @IsOptional() @IsString() @Matches(ISO_DAY) dueOn?: string
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() templateId?: string

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  divisionCodes?: string[]

  @ApiPropertyOptional({ type: [TargetInputDto], description: '준비 중에만 전체 교체' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => TargetInputDto)
  targets?: TargetInputDto[]
}

export class AddTargetsDto {
  @ApiProperty({ type: [TargetInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => TargetInputDto)
  targets: TargetInputDto[]
}

export class CampaignQueryDto {
  @ApiPropertyOptional({ enum: CAMPAIGN_STATUSES })
  @IsOptional()
  @IsIn(CAMPAIGN_STATUSES)
  status?: CampaignStatus
  @ApiPropertyOptional() @IsOptional() @IsString() division?: string
}

export class CampaignTemplateRefDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty({ type: Number, nullable: true, description: '시작 시 고정' }) versionNo: number | null
}

export class CampaignTargetDto {
  @ApiProperty({ format: 'uuid' }) systemId: string
  @ApiProperty() systemName: string
  @ApiProperty({ format: 'uuid' }) assessorId: string
  @ApiProperty() assessorName: string
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) selfCheckerId: string | null
  @ApiProperty({ type: String, nullable: true }) selfCheckerName: string | null
  @ApiProperty({ type: String, nullable: true }) assessmentCode: string | null
}

export class CampaignDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty({ format: 'date' }) dueOn: string
  @ApiProperty({ enum: CAMPAIGN_STATUSES }) status: string
  @ApiProperty({ type: CampaignTemplateRefDto }) template: CampaignTemplateRefDto
  @ApiProperty({ type: [String] }) divisionCodes: string[]
  @ApiProperty({
    type: [CampaignTargetDto],
    description: '목록 응답에서는 비어 있다(targetCount로 수를 본다)',
  })
  targets: CampaignTargetDto[]
  @ApiProperty({ description: '대상 시스템 수' }) targetCount: number
  @ApiProperty({ type: 'object', additionalProperties: { type: 'integer' }, description: '단계별 건수' })
  progress: Record<string, number>
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) startedAt: string | null
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) closedAt: string | null
  @ApiProperty() canManage: boolean
}

export class StartCreatedDto {
  @ApiProperty() systemId: string
  @ApiProperty() code: string
}

export class StartSkippedDto {
  @ApiProperty() systemId: string
  @ApiProperty() code: string
  @ApiProperty({ enum: ['exists', 'inactive'] }) reason: string
}

export class StartResultDto {
  @ApiProperty({ type: [StartCreatedDto] }) created: StartCreatedDto[]
  @ApiProperty({ type: [StartSkippedDto] }) skipped: StartSkippedDto[]
}

export class AssigneeOptionsQueryDto {
  @ApiProperty({ type: [String], description: '시스템 ID 목록' })
  @Transform(({ value }: { value: unknown }) =>
    Array.isArray(value) ? (value as unknown[]) : value ? [value] : [],
  )
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID('all', { each: true })
  systemId: string[]
}

export class AssigneeOptionDto {
  @ApiProperty({ format: 'uuid' }) systemId: string
  @ApiProperty() systemName: string
  @ApiProperty() division: string
  @ApiProperty() active: boolean
  @ApiProperty({ type: [UserRefDto] }) architects: UserRefDto[]
  @ApiProperty({ type: [UserRefDto] }) delivery: UserRefDto[]
  @ApiProperty({ type: String, nullable: true }) defaultAssessorId: string | null
  @ApiProperty({ type: String, nullable: true }) defaultSelfCheckerId: string | null
}

export class DivisionPeopleDto {
  @ApiProperty() division: string
  @ApiProperty({ type: [UserRefDto] }) architects: UserRefDto[]
  @ApiProperty({ type: [UserRefDto] }) delivery: UserRefDto[]
}

export class TargetSystemOptionDto {
  @ApiProperty({ format: 'uuid' }) systemId: string
  @ApiProperty() systemName: string
  @ApiProperty() division: string
  @ApiProperty() active: boolean
  @ApiProperty({ type: String, nullable: true }) defaultAssessorId: string | null
  @ApiProperty({ type: String, nullable: true }) defaultSelfCheckerId: string | null
}

export class TargetOptionsDto {
  @ApiProperty({
    type: [DivisionPeopleDto],
    description: '부문별 아키텍트(평가 담당)·수행팀(자가 점검 담당)',
  })
  people: DivisionPeopleDto[]
  @ApiProperty({
    type: [TargetSystemOptionDto],
    description: '대상 부문의 사용 중 시스템 + 이미 대상인 시스템',
  })
  systems: TargetSystemOptionDto[]
}
