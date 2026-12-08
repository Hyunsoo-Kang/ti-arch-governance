import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform } from 'class-transformer'
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsOptional, IsString, Length } from 'class-validator'
import { DIVISION_CODES } from '../../../../shared/authz/index.js'
import { toBool } from '../../../../shared/http/query-transforms.js'
import { CLIENT_LIMITS } from '../../domain/client.js'

const DIVISIONS = DIVISION_CODES.filter((c) => c !== 'COMMON')

export class ClientDivisionDto {
  @ApiProperty({ enum: DIVISION_CODES, enumName: 'DivisionCode' }) code: string
  @ApiProperty() name: string
}

/** 프로젝트·시스템·범위에서 고객사를 가리킬 때 */
export class ClientRefDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ example: '삼성생명' }) name: string
}

export class ClientDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ example: '삼성생명' }) name: string
  @ApiProperty({ type: [String] }) aliases: string[]
  @ApiProperty({ type: ClientDivisionDto }) division: ClientDivisionDto
  @ApiProperty() active: boolean
  @ApiProperty({ description: '이 고객사에 속한 프로젝트 수' }) projectCount: number
  @ApiProperty({ description: '이 고객사에 속한 시스템 수' }) systemCount: number
  @ApiProperty({ description: '고치기·사용 중지 가능(관리자, 그 부문 아키텍트)' }) canManage: boolean
}

export class ClientQueryDto {
  @ApiPropertyOptional({ enum: DIVISIONS, enumName: 'DivisionCode' })
  @IsOptional()
  @IsIn(DIVISIONS)
  division?: (typeof DIVISION_CODES)[number]

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  includeInactive?: boolean
}

export class CreateClientDto {
  @ApiProperty({ enum: DIVISIONS, enumName: 'DivisionCode' })
  @IsIn(DIVISIONS)
  divisionCode: (typeof DIVISION_CODES)[number]

  @ApiProperty({ minLength: 1, maxLength: CLIENT_LIMITS.name })
  @IsString()
  @Length(1, 200)
  name: string

  @ApiPropertyOptional({ type: [String], maxItems: CLIENT_LIMITS.aliases })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  aliases?: string[]
}

export class UpdateClientDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: CLIENT_LIMITS.name })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  name?: string

  @ApiPropertyOptional({ type: [String], maxItems: CLIENT_LIMITS.aliases })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  aliases?: string[]

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  active?: boolean
}
