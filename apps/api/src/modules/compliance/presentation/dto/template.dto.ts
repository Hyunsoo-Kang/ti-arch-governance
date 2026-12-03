import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator'
import { ARCHITECT_AREAS } from '../../../../shared/authz/index.js'
import { CmpGroundDto, CmpGroundRefDto } from './common.dto.js'

export class TemplateItemInputDto {
  @ApiPropertyOptional({ description: '기존 항목이면 번호 유지, 새 항목은 생략' })
  @IsOptional()
  @IsInt()
  @Min(1)
  no?: number

  @ApiProperty({ maxLength: 500 }) @IsString() @MaxLength(500) question: string

  @ApiPropertyOptional({ type: String, maxLength: 1000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  guide?: string | null

  @ApiProperty() @IsBoolean() required: boolean
  @ApiProperty() @IsBoolean() evidenceRequired: boolean

  @ApiPropertyOptional({ type: String, enum: ARCHITECT_AREAS, nullable: true })
  @IsOptional()
  @IsIn([...ARCHITECT_AREAS, null])
  area?: 'AA' | 'TA' | 'DA' | null

  @ApiPropertyOptional({ type: [CmpGroundRefDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => CmpGroundRefDto)
  grounds?: CmpGroundRefDto[]
}

export class CmpStageInputDto {
  @ApiProperty({ maxLength: 40 }) @IsString() @MaxLength(40) name: string

  @ApiProperty({ type: String, enum: ARCHITECT_AREAS, nullable: true })
  @IsIn([...ARCHITECT_AREAS, null])
  area: 'AA' | 'TA' | 'DA' | null
}

export class CreateTemplateDto {
  @ApiProperty({ maxLength: 60 }) @IsString() @MaxLength(60) name: string

  @ApiPropertyOptional({ type: String, maxLength: 500, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null

  @ApiProperty({ type: [TemplateItemInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => TemplateItemInputDto)
  items: TemplateItemInputDto[]

  @ApiPropertyOptional({ minimum: 500, maximum: 1000, default: 900 })
  @IsOptional()
  @IsInt()
  @Min(500)
  @Max(1000)
  passThreshold?: number

  @ApiProperty({ type: [CmpStageInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => CmpStageInputDto)
  stages: CmpStageInputDto[]
}

export class UpdateTemplateDto {
  @ApiPropertyOptional({ maxLength: 60 }) @IsOptional() @IsString() @MaxLength(60) name?: string

  @ApiPropertyOptional({ type: String, maxLength: 500, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null

  @ApiPropertyOptional({ description: 'false면 사용 중지(삭제는 없음)' })
  @IsOptional()
  @IsBoolean()
  active?: boolean
}

export class PublishTemplateDto {
  @ApiProperty({ type: [TemplateItemInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => TemplateItemInputDto)
  items: TemplateItemInputDto[]

  @ApiPropertyOptional({ minimum: 500, maximum: 1000 })
  @IsOptional()
  @IsInt()
  @Min(500)
  @Max(1000)
  passThreshold?: number
}

export class PublishLineDto {
  @ApiProperty({ type: [CmpStageInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => CmpStageInputDto)
  stages: CmpStageInputDto[]
}

export class TemplateItemDto {
  @ApiProperty() no: number
  @ApiProperty() question: string
  @ApiProperty({ type: String, nullable: true }) guide: string | null
  @ApiProperty() required: boolean
  @ApiProperty() evidenceRequired: boolean
  @ApiProperty({ type: String, enum: ARCHITECT_AREAS, nullable: true }) area: string | null
  @ApiProperty({ type: [CmpGroundDto] }) grounds: CmpGroundDto[]
  @ApiProperty() groundChanged: boolean
}

export class TemplateVersionDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ format: 'uuid' }) templateId: string
  @ApiProperty() versionNo: number
  @ApiProperty() passThreshold: number
  @ApiProperty({ format: 'date-time' }) createdAt: string
  @ApiProperty({ type: [TemplateItemDto] }) items: TemplateItemDto[]
}

export class CmpStageDto {
  @ApiProperty() order: number
  @ApiProperty() name: string
  @ApiProperty({ type: String, enum: ARCHITECT_AREAS, nullable: true }) area: string | null
}

export class ApprovalLineDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ format: 'uuid' }) templateId: string
  @ApiProperty() versionNo: number
  @ApiProperty({ type: [CmpStageDto] }) stages: CmpStageDto[]
}

export class TemplateVersionNoDto {
  @ApiProperty() versionNo: number
  @ApiProperty({ format: 'date-time' }) createdAt: string
}

export class TemplateDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty({ type: String, nullable: true }) description: string | null
  @ApiProperty() active: boolean
  @ApiProperty({ type: TemplateVersionDto }) version: TemplateVersionDto
  @ApiProperty({ type: ApprovalLineDto }) approvalLine: ApprovalLineDto
  @ApiProperty() groundChanged: boolean
  @ApiProperty({ type: [TemplateVersionNoDto] }) versions: TemplateVersionNoDto[]
}

export class TemplateQueryDto {
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) versionNo?: number
}
