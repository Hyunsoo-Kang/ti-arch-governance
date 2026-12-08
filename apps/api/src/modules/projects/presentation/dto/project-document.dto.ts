import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Max, Min, ValidateIf } from 'class-validator'
import {
  DOCUMENT_KINDS,
  DOCUMENT_LIMITS,
  DOCUMENT_MEDIA_TYPES,
  type DocumentKind,
  type DocumentMediaType,
} from '../../domain/document.js'

export class IssueProjectDocumentDto {
  @ApiProperty({
    enum: DOCUMENT_KINDS,
    enumName: 'ProjectDocumentKind',
    description: '새 판이면 무시(그 문서 것)',
  })
  @IsIn(DOCUMENT_KINDS)
  kind: DocumentKind

  @ApiProperty({ maxLength: DOCUMENT_LIMITS.title, description: '새 판이면 무시(그 문서 것)' })
  @IsString()
  @Length(1, DOCUMENT_LIMITS.title)
  title: string

  @ApiPropertyOptional({ maxLength: DOCUMENT_LIMITS.note, nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @Length(0, DOCUMENT_LIMITS.note)
  note?: string | null

  @ApiProperty({ maxLength: 255 })
  @IsString()
  @Length(1, 255)
  fileName: string

  @ApiProperty({ enum: DOCUMENT_MEDIA_TYPES, enumName: 'ProjectDocumentMediaType' })
  @IsIn(DOCUMENT_MEDIA_TYPES)
  mediaType: DocumentMediaType

  @ApiProperty({ minimum: 1, maximum: DOCUMENT_LIMITS.maxBytes })
  @IsInt()
  @Min(1)
  @Max(DOCUMENT_LIMITS.maxBytes)
  sizeBytes: number

  @ApiPropertyOptional({ format: 'uuid', description: '주면 그 문서의 새 판' })
  @IsOptional()
  @IsUUID()
  seriesId?: string
}

export class IssuedProjectDocumentDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ description: '브라우저가 PUT으로 직접 올린다' }) uploadUrl: string
  @ApiProperty({ format: 'date-time' }) expiresAt: string
}

export class ProjectDocumentUploaderDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
}

export class ProjectDocumentRevisionDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ minimum: 1 }) revision: number
  @ApiProperty() fileName: string
  @ApiProperty({ enum: DOCUMENT_MEDIA_TYPES, enumName: 'ProjectDocumentMediaType' })
  mediaType: DocumentMediaType
  @ApiProperty() sizeBytes: number
  @ApiProperty({ type: String, nullable: true }) note: string | null
  @ApiProperty({ type: ProjectDocumentUploaderDto, nullable: true })
  uploadedBy: ProjectDocumentUploaderDto | null
  @ApiProperty({ format: 'date-time' }) uploadedAt: string
}

export class ProjectDocumentSeriesDto {
  @ApiProperty({ format: 'uuid' }) seriesId: string
  @ApiProperty({ enum: DOCUMENT_KINDS, enumName: 'ProjectDocumentKind' }) kind: DocumentKind
  @ApiProperty() title: string
  @ApiProperty({ type: ProjectDocumentRevisionDto }) latest: ProjectDocumentRevisionDto
  @ApiProperty({ type: [ProjectDocumentRevisionDto], description: '지난 판(새것부터)' })
  previous: ProjectDocumentRevisionDto[]
}

export class ProjectDocumentListDto {
  @ApiProperty({ description: '올리기·새 판·보관을 할 수 있는가' }) canManage: boolean
  @ApiProperty({ type: [ProjectDocumentSeriesDto] }) series: ProjectDocumentSeriesDto[]
}
