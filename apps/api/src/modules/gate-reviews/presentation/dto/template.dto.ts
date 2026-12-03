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
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator'
import { ARCHITECT_AREAS } from '../../../../shared/authz/index.js'
import { CitationDto, GroundRefDto } from './ground.dto.js'

export class ChecklistItemInputDto {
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

  @ApiPropertyOptional({ type: [GroundRefDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => GroundRefDto)
  grounds?: GroundRefDto[]
}

export class PublishChecklistDto {
  @ApiProperty({ type: [ChecklistItemInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ChecklistItemInputDto)
  items: ChecklistItemInputDto[]
}

export class ChecklistItemDto {
  @ApiProperty() no: number
  @ApiProperty() question: string
  @ApiProperty({ type: String, nullable: true }) guide: string | null
  @ApiProperty() required: boolean
  @ApiProperty() evidenceRequired: boolean
  @ApiProperty({ type: [CitationDto] }) grounds: CitationDto[]
  @ApiPropertyOptional({ description: '근거가 대체·폐기됨' }) groundChanged?: boolean
}

export class ChecklistVersionDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ format: 'uuid' }) gateId: string
  @ApiProperty() versionNo: number
  @ApiProperty({ type: [ChecklistItemDto] }) items: ChecklistItemDto[]
  @ApiProperty({ format: 'date-time' }) createdAt: string
}

export class StageInputDto {
  @ApiProperty({ maxLength: 40 }) @IsString() @MaxLength(40) name: string

  @ApiProperty({
    enum: ARCHITECT_AREAS,
    enumName: 'ArchitectArea',
    nullable: true,
    description: 'null이면 영역 무관',
  })
  @IsOptional()
  @IsIn([...ARCHITECT_AREAS, null])
  area: (typeof ARCHITECT_AREAS)[number] | null
}

export class PublishApprovalLineDto {
  @ApiProperty({ type: [StageInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => StageInputDto)
  stages: StageInputDto[]
}

export class StageDto {
  @ApiProperty() order: number
  @ApiProperty() name: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea', nullable: true })
  area: (typeof ARCHITECT_AREAS)[number] | null
}

export class ApprovalLineVersionDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ format: 'uuid' }) gateId: string
  @ApiProperty() versionNo: number
  @ApiProperty({ type: [StageDto] }) stages: StageDto[]
  @ApiProperty({ format: 'date-time' }) createdAt: string
}

export class TemplateVersionQueryDto {
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) versionNo?: number
}
