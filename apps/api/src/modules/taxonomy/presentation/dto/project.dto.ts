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
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator'
import { DIVISION_CODES } from '../../../../shared/authz/index.js'

const STATUSES = ['active', 'closed'] as const
const DATE = /^\d{4}-\d{2}-\d{2}$/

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

export class ProjectDto extends ProjectRefDto {
  @ApiProperty() divisionName: string
  @ApiProperty({ type: String, nullable: true }) description: string | null
  @ApiProperty({ type: String, format: 'date', nullable: true }) startsOn: string | null
  @ApiProperty({ type: String, format: 'date', nullable: true }) endsOn: string | null
  @ApiProperty({ type: [ProjectSystemDto] }) systems: ProjectSystemDto[]
  @ApiProperty({ description: '수정 시 If-Match' }) etag: string
}

export class ProjectPageDto {
  @ApiProperty({ type: [ProjectDto] }) items: ProjectDto[]
  @ApiProperty() total: number
  @ApiProperty() page: number
  @ApiProperty() limit: number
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

  @ApiPropertyOptional({ enum: STATUSES, enumName: 'ProjectStatus' })
  @IsOptional()
  @IsIn(STATUSES)
  status?: (typeof STATUSES)[number]

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number
}

class ProjectFieldsDto {
  @ApiPropertyOptional({ maxLength: 500, nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @Length(0, 500)
  description?: string | null

  @ApiPropertyOptional({ format: 'date', nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Matches(DATE)
  startsOn?: string | null

  @ApiPropertyOptional({ format: 'date', nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Matches(DATE)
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
