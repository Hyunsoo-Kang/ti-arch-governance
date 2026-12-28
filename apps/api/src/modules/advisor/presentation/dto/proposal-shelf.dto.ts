import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator'
import { DIVISION_CODES } from '../../../../shared/authz/index.js'

export const SHELF_LIMIT = 10

export class ProposalShelfQueryDto {
  @ApiPropertyOptional({ maxLength: 60, description: '프로젝트 이름·코드, 고객사' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  q?: string

  @ApiPropertyOptional({ description: 'true 시작한 제안서만, false 아직 없는 진행 프로젝트만' })
  @IsOptional()
  @Transform(({ obj, key }) => {
    const raw = (obj as Record<string, unknown>)[key]
    return raw === 'true' ? true : raw === 'false' ? false : raw
  })
  @IsBoolean()
  started?: boolean

  @ApiPropertyOptional({ format: 'uuid', description: '한 프로젝트만' })
  @IsOptional()
  @IsUUID()
  projectId?: string

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number

  @ApiPropertyOptional({ minimum: 1, maximum: 20, default: SHELF_LIMIT })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit?: number
}

export class ProposalChapterDto {
  @ApiProperty() id: string
  @ApiProperty() title: string
  @ApiProperty({ type: [Number], description: '끝 항목마다의 장표 수. 0이면 아직 안 씀' }) items: number[]
}

export class ProposalSummaryDto {
  @ApiProperty({ format: 'uuid' }) projectId: string
  @ApiProperty() code: string
  @ApiProperty() name: string
  @ApiProperty({ enum: DIVISION_CODES, enumName: 'DivisionCode' }) division: string
  @ApiProperty() divisionName: string
  @ApiProperty({ type: String, nullable: true }) clientName: string | null
  @ApiProperty({ description: '끝난 프로젝트' }) closed: boolean
  @ApiProperty() canEdit: boolean
  @ApiProperty({ description: '목차를 저장한 적이 있는지' }) started: boolean
  @ApiProperty({ type: [ProposalChapterDto] }) chapters: ProposalChapterDto[]
  @ApiProperty({ description: '목차에 들어간 원칙(볼 수 있는 것)' }) placed: number
  @ApiProperty({ description: '이 프로젝트 원칙(볼 수 있는 것)' }) principles: number
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) updatedAt: string | null
  @ApiProperty({ type: String, nullable: true }) updatedBy: string | null
}

export class ProposalShelfDto {
  @ApiProperty({ type: [ProposalSummaryDto] }) items: ProposalSummaryDto[]
  @ApiProperty() total: number
  @ApiProperty() page: number
  @ApiProperty() limit: number
}
