import { ApiProperty } from '@nestjs/swagger'
import { IsBoolean, IsIn, IsInt, IsString, IsUUID, Length, Max, Min } from 'class-validator'
import {
  ATTACHMENT_LIMITS,
  MEDIA_TYPES,
  type MediaType,
  SEND_MODES,
  type SendMode,
} from '../../domain/attachment.js'

export class RedactionsDto {
  @ApiProperty() phone: number
  @ApiProperty() email: number
  @ApiProperty() rrn: number
  @ApiProperty() card: number
  @ApiProperty() account: number
}

export class AttachmentUseDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() id: string
  @ApiProperty({ enum: SEND_MODES }) @IsIn(SEND_MODES) sendMode: SendMode
  @ApiProperty({ description: '그림·개인정보 원본 전송 확인(FR-001b)' })
  @IsBoolean()
  confirmedUnmasked: boolean
}

export class IssueAttachmentDto {
  @ApiProperty({ maxLength: 200 }) @IsString() @Length(1, 200) fileName: string
  @ApiProperty({ enum: MEDIA_TYPES, enumName: 'AttachmentMediaType' })
  @IsIn(MEDIA_TYPES)
  mediaType: MediaType
  @ApiProperty({ minimum: 1, maximum: ATTACHMENT_LIMITS.maxBytes })
  @IsInt()
  @Min(1)
  @Max(ATTACHMENT_LIMITS.maxBytes)
  sizeBytes: number
}

export class IssuedAttachmentDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ description: '브라우저가 PUT으로 직접 올린다' }) uploadUrl: string
  @ApiProperty({ format: 'date-time' }) expiresAt: string
}

export class AttachmentDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() fileName: string
  @ApiProperty({ enum: MEDIA_TYPES, enumName: 'AttachmentMediaType' }) mediaType: string
  @ApiProperty() sizeBytes: number
  @ApiProperty({ type: Number, nullable: true }) pageCount: number | null
  @ApiProperty() hasImages: boolean
  @ApiProperty({ type: RedactionsDto }) textRedactions: RedactionsDto
  @ApiProperty({ description: 'PDF 원본 전송 시 가릴 수 없는 개인정보가 있음' })
  pdfTextHasPersonalData: boolean
  @ApiProperty({ enum: ['uploaded', 'ready', 'rejected'] }) status: string
  @ApiProperty({ type: String, nullable: true }) rejectReason: string | null
}
