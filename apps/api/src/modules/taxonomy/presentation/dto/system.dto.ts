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
  Length,
  Max,
  Min,
} from 'class-validator'
import { DIVISION_CODES } from '../../../../shared/authz/index.js'

const toBool = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value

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

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  includeInactive?: boolean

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

export class CreateSystemDto {
  @ApiProperty({ minLength: 1, maxLength: 80 })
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
}

export class UpdateSystemDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: 80 })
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
