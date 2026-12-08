import { SYSTEM_NAME_MAX } from '@tig/rules'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  ValidateIf,
} from 'class-validator'
import { DIVISION_CODES } from '../../../../shared/authz/index.js'
import { PageLimit, PageNumber } from '../../../../shared/http/pagination.js'
import { toBool } from '../../../../shared/http/query-transforms.js'
import { ClientRefDto } from './client.dto.js'

export class SystemDivisionDto {
  @ApiProperty({ enum: DIVISION_CODES, enumName: 'DivisionCode' }) code: string
  @ApiProperty() name: string
}

export class SystemRefDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
}

export class SystemDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ example: '차세대 계정계' }) name: string
  @ApiProperty({ type: [String] }) aliases: string[]
  @ApiProperty({ type: SystemDivisionDto }) division: SystemDivisionDto
  @ApiProperty({ type: ClientRefDto, nullable: true, description: '053 고객사' }) client: ClientRefDto | null
  @ApiProperty() active: boolean
  @ApiProperty({ type: SystemRefDto, nullable: true }) mergedInto: SystemRefDto | null
}

export class SystemPageDto {
  @ApiProperty({ type: [SystemDto] }) items: SystemDto[]
  @ApiProperty() total: number
  @ApiProperty() page: number
  @ApiProperty() limit: number
}

export class SystemQueryDto {
  @ApiPropertyOptional({ maxLength: 60 })
  @IsOptional()
  @IsString()
  @Length(0, 60)
  q?: string

  @ApiPropertyOptional({ format: 'uuid', description: '053 이 고객사의 시스템만' })
  @IsOptional()
  @IsUUID()
  clientId?: string

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  includeInactive?: boolean

  @PageNumber()
  page?: number

  @PageLimit()
  limit?: number
}

export class CreateSystemDto {
  @ApiProperty({ minLength: 1, maxLength: SYSTEM_NAME_MAX })
  @IsString()
  @Length(1, 80)
  name: string

  @ApiPropertyOptional({ type: [String], maxItems: 10 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @Length(1, 60, { each: true })
  aliases?: string[]

  @ApiProperty({ enum: DIVISION_CODES, enumName: 'DivisionCode' })
  @IsIn(DIVISION_CODES)
  divisionCode: (typeof DIVISION_CODES)[number]

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: '053 고객사(그 부문의 고객사). null이면 없음',
  })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  clientId?: string | null
}

export class UpdateSystemDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: SYSTEM_NAME_MAX })
  @IsOptional()
  @IsString()
  @Length(1, 80)
  name?: string

  @ApiPropertyOptional({ type: [String], maxItems: 10 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @Length(1, 60, { each: true })
  aliases?: string[]

  @ApiPropertyOptional({ enum: DIVISION_CODES, enumName: 'DivisionCode' })
  @IsOptional()
  @IsIn(DIVISION_CODES)
  divisionCode?: (typeof DIVISION_CODES)[number]

  @ApiPropertyOptional({
    type: String,
    format: 'uuid',
    nullable: true,
    description: '053 고객사(그 부문의 고객사). null이면 없음',
  })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  clientId?: string | null

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  active?: boolean
}

export class MergeSystemDto {
  @ApiProperty({ format: 'uuid', description: '남는 시스템' })
  @IsUUID()
  intoId: string
}
