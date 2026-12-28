import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { OUTLINE_CONTENT_LIMITS, OUTLINE_LIMITS } from '@tig/rules'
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
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator'
import { ARCHITECT_AREAS, type ArchitectArea } from '../../../../shared/authz/index.js'
import { VERSION_STATUSES } from '../../../artifacts/index.js'

const DRAFT_STATUSES = ['running', 'ready', 'failed'] as const
const SEND_MODES = ['original', 'masked_text'] as const

export class OutlineRowDto {
  @ApiProperty({ maxLength: 40, description: '목차 안에서 겹치지 않는 줄 id' })
  @IsString()
  @Length(1, 40)
  id: string

  @ApiProperty({ minimum: 1, maximum: OUTLINE_LIMITS.levels, description: '1 장 · 2 절 · 3 항' })
  @IsInt()
  @Min(1)
  @Max(OUTLINE_LIMITS.levels)
  level: number

  @ApiProperty({ maxLength: OUTLINE_LIMITS.title })
  @IsString()
  @MaxLength(OUTLINE_LIMITS.title)
  title: string

  @ApiProperty({ maxLength: OUTLINE_LIMITS.gist, description: '작성 요지' })
  @IsString()
  @MaxLength(OUTLINE_LIMITS.gist)
  gist: string

  @ApiProperty({ description: 'RFP가 정한 목차 그대로인 줄' })
  @IsBoolean()
  fromRfp: boolean

  @ApiProperty({
    type: [String],
    maxItems: OUTLINE_LIMITS.principles,
    description: '여기서 다루는 원칙 코드',
  })
  @IsArray()
  @ArrayMaxSize(OUTLINE_LIMITS.principles)
  @Matches(/^PRN-[A-Z]{2}-\d{4,}$/, { each: true })
  principles: string[]
}

export class SaveOutlineDto {
  @ApiProperty({ type: [OutlineRowDto], maxItems: OUTLINE_LIMITS.rows })
  @IsArray()
  @ArrayMaxSize(OUTLINE_LIMITS.rows)
  @ValidateNested({ each: true })
  @Type(() => OutlineRowDto)
  rows: OutlineRowDto[]

  @ApiPropertyOptional({ format: 'uuid', description: '적용한 AI 초안. 저장하면서 지운다' })
  @IsOptional()
  @IsUUID()
  draftId?: string
}

export class SavedOutlineDto {
  @ApiProperty() etag: string
}

export class OutlineDocumentDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() id: string
  @ApiProperty({ enum: SEND_MODES }) @IsIn(SEND_MODES) sendMode: (typeof SEND_MODES)[number]
  @ApiProperty() @IsBoolean() confirmedUnmasked: boolean
}

export class StartOutlineDraftDto {
  @ApiPropertyOptional({ type: OutlineDocumentDto, description: '읽을 RFP(프로젝트 문서). 없으면 기본 목차' })
  @IsOptional()
  @ValidateNested()
  @Type(() => OutlineDocumentDto)
  document?: OutlineDocumentDto

  @ApiPropertyOptional({ maxLength: OUTLINE_LIMITS.instruction })
  @IsOptional()
  @IsString()
  @MaxLength(OUTLINE_LIMITS.instruction)
  instruction?: string
}

export class StartedOutlineDraftDto {
  @ApiProperty({ format: 'uuid' }) id: string
}

export class OutlinePrincipleDto {
  @ApiProperty() code: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' }) area: ArchitectArea
  @ApiProperty() name: string
  @ApiProperty({ type: String, nullable: true, description: '이름 맨 앞 [번호]' }) requirementId:
    string | null
  @ApiProperty({ enum: VERSION_STATUSES, enumName: 'VersionStatus' }) status: string
}

export class OutlineDraftDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ enum: DRAFT_STATUSES }) status: (typeof DRAFT_STATUSES)[number]
  @ApiProperty({ type: [OutlineRowDto] }) rows: OutlineRowDto[]
  @ApiProperty({ type: [String], description: '사람이 정하거나 확인할 점' }) notes: string[]
  @ApiProperty({ description: 'RFP에서 정해진 제안서 목차를 찾았는지' }) tocFound: boolean
  @ApiProperty({ type: String, nullable: true }) documentTitle: string | null
  @ApiProperty({ format: 'date-time' }) startedAt: string
}

export class OutlinePageDto {
  @ApiProperty({ maxLength: OUTLINE_CONTENT_LIMITS.topic, description: '장표 소주제' })
  @IsString()
  @MaxLength(OUTLINE_CONTENT_LIMITS.topic)
  topic: string

  @ApiProperty({ type: [String], maxItems: OUTLINE_CONTENT_LIMITS.lines })
  @IsArray()
  @ArrayMaxSize(OUTLINE_CONTENT_LIMITS.lines)
  @IsString({ each: true })
  @MaxLength(OUTLINE_CONTENT_LIMITS.line, { each: true })
  lines: string[]
}

export class SaveOutlineContentDto {
  @ApiProperty({ maxLength: OUTLINE_CONTENT_LIMITS.catchphrase, description: '캐치프레이즈' })
  @IsString()
  @MaxLength(OUTLINE_CONTENT_LIMITS.catchphrase)
  catchphrase: string

  @ApiProperty({ type: [OutlinePageDto], maxItems: OUTLINE_CONTENT_LIMITS.pages, description: '장표' })
  @IsArray()
  @ArrayMaxSize(OUTLINE_CONTENT_LIMITS.pages)
  @ValidateNested({ each: true })
  @Type(() => OutlinePageDto)
  pages: OutlinePageDto[]
}

export class OutlineContentDto {
  @ApiProperty() rowId: string
  @ApiProperty({ description: '저장할 때 If-Match로 보낸다. 내용이 없던 줄은 "0"' }) etag: string
  @ApiProperty({ enum: DRAFT_STATUSES, description: 'running이면 AI가 쓰는 중' })
  status: (typeof DRAFT_STATUSES)[number]
  @ApiProperty() catchphrase: string
  @ApiProperty({ type: [OutlinePageDto] }) pages: OutlinePageDto[]
  @ApiProperty({ description: 'AI가 다시 쓰기 전 내용으로 되돌릴 수 있는지' }) canUndo: boolean
}

export class StartOutlineContentDto {
  @ApiProperty({ type: [String], maxItems: OUTLINE_CONTENT_LIMITS.rowsPerRun, description: '쓸 목차 줄 id' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(OUTLINE_CONTENT_LIMITS.rowsPerRun)
  @IsString({ each: true })
  @Length(1, 40, { each: true })
  rowIds: string[]

  @ApiPropertyOptional({ maxLength: OUTLINE_LIMITS.instruction })
  @IsOptional()
  @IsString()
  @MaxLength(OUTLINE_LIMITS.instruction)
  instruction?: string
}

export class StartedOutlineContentDto {
  @ApiProperty({ type: [String], description: 'AI가 쓰기 시작한 줄' }) rowIds: string[]
}

export class ProjectOutlineDto {
  @ApiProperty() canEdit: boolean
  @ApiProperty({ description: '저장할 때 If-Match로 보낸다' }) etag: string
  @ApiProperty({ type: [OutlineRowDto] }) rows: OutlineRowDto[]
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) updatedAt: string | null
  @ApiProperty({ type: String, nullable: true }) updatedBy: string | null
  @ApiProperty({ type: [OutlinePrincipleDto], description: '이 프로젝트 원칙 중 볼 수 있는 것(초안 포함)' })
  principles: OutlinePrincipleDto[]
  @ApiProperty({
    type: [OutlineContentDto],
    description: '줄마다의 캐치프레이즈와 장표. 쓴 적 없는 줄은 없다',
  })
  contents: OutlineContentDto[]
  @ApiProperty({ type: OutlineDraftDto, nullable: true, description: 'AI 초안(고칠 수 있는 사람만)' })
  draft: OutlineDraftDto | null
}
