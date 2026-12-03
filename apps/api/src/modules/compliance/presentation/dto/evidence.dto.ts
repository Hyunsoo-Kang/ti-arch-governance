import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsOptional, IsString, Matches } from 'class-validator'
import { ITEM_KEY, SELF_ANSWERS } from '../../domain/cmp-body.js'

export class EvidenceChecklistDto {
  @ApiProperty({ description: 'REV-0012@v1 C-3' }) citation: string
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() no: number
  @ApiProperty() gate: string
  @ApiProperty() question: string
  @ApiProperty({ type: String, enum: SELF_ANSWERS, nullable: true }) answer: string | null
  @ApiProperty() note: string
  @ApiProperty({ description: '같은 근거의 다른 버전 응답' }) otherVersion: boolean
}

export class EvidenceFindingDto {
  @ApiProperty({ description: 'REV-0012@v1 F-2' }) citation: string
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() no: number
  @ApiProperty() title: string
  @ApiProperty({ enum: ['high', 'medium', 'low'] }) severity: string
  @ApiProperty({ enum: ['open', 'resolved', 'closed', 'accepted'] }) status: string
}

export class EvidenceAdrDto {
  @ApiProperty({ description: 'ADR-0046@v2' }) citation: string
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() title: string
  @ApiProperty({ type: String, nullable: true }) exceptionReason: string | null
}

export class PreviousExceptionDto {
  @ApiProperty() from: string
  @ApiProperty({ enum: ['adr', 'own'] }) kind: string
  @ApiProperty({ type: String, nullable: true }) adr: string | null
  @ApiProperty({ type: String, format: 'date', nullable: true }) expiresOn: string | null
  @ApiProperty() expired: boolean
}

export class EvidenceCandidatesDto {
  @ApiProperty() key: string
  @ApiProperty({ type: [EvidenceChecklistDto] }) checklist: EvidenceChecklistDto[]
  @ApiProperty({ type: [EvidenceFindingDto] }) findings: EvidenceFindingDto[]
  @ApiProperty({ type: [EvidenceAdrDto] }) adrs: EvidenceAdrDto[]
  @ApiProperty({ type: PreviousExceptionDto, nullable: true }) previousException: PreviousExceptionDto | null
}

export class EvidenceQueryDto {
  @ApiPropertyOptional({ pattern: '^[KB]-\\d+$' }) @IsOptional() @IsString() @Matches(ITEM_KEY) key?: string
}
