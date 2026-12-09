import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator'
import { FOLLOWUP_LIMITS, ITEM_STATUSES } from '../../domain/proposal-followup.js'
import { AttachmentUseDto } from './attachment.dto.js'

/** 056 가정·질문 한 줄 */
export class ProposalItemDto {
  @ApiProperty({ description: 'A-n 또는 Q-n' }) key: string
  @ApiProperty({ enum: ['assumption', 'question'] }) kind: string
  @ApiProperty({ description: '골격의 가정·질문 원문' }) text: string
  @ApiProperty({ enum: ITEM_STATUSES, enumName: 'ProposalItemStatus' }) status: string
  @ApiProperty({ type: String, nullable: true, description: '바뀜: 새 내용, 틀림: 이유, 답함: 고객 답' })
  content: string | null
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) documentId: string | null
  @ApiProperty({ type: String, nullable: true }) note: string | null
  @ApiProperty({ description: '본문에 아직 반영하지 않은 바뀜' }) pending: boolean
  @ApiProperty({ type: [String], description: '기댄 장(가정) 또는 영향 장(질문)' }) sections: string[]
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) updatedAt: string | null
}

export class ProposalReleaseWarningsDto {
  @ApiProperty() openAssumptions: number
  @ApiProperty() openQuestions: number
  @ApiProperty() unmet: number
  @ApiProperty() conflicts: number
  @ApiProperty() failedSections: number
}

export class ProposalReleaseDto {
  @ApiProperty() number: number
  @ApiProperty() note: string
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: string
  @ApiProperty({ type: String, nullable: true }) finalizedBy: string | null
  @ApiProperty({ type: ProposalReleaseWarningsDto }) warnings: ProposalReleaseWarningsDto
  @ApiProperty() warningTotal: number
}

export class ProposalUpdateItemDto {
  @ApiProperty({ enum: ITEM_STATUSES, enumName: 'ProposalItemStatus' })
  @IsIn(ITEM_STATUSES)
  status: (typeof ITEM_STATUSES)[number]
  @ApiPropertyOptional({ type: String, nullable: true, maxLength: FOLLOWUP_LIMITS.answer })
  @IsOptional()
  @IsString()
  @MaxLength(FOLLOWUP_LIMITS.answer)
  content?: string | null
  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true, description: '근거 프로젝트 문서' })
  @IsOptional()
  @IsUUID()
  documentId?: string | null
  @ApiPropertyOptional({ type: String, nullable: true, maxLength: FOLLOWUP_LIMITS.note })
  @IsOptional()
  @IsString()
  @MaxLength(FOLLOWUP_LIMITS.note)
  note?: string | null
}

export class ProposalApplyPreviewItemDto {
  @ApiProperty() key: string
  @ApiProperty({ enum: ['assumption', 'question'] }) kind: string
  @ApiProperty() text: string
  @ApiProperty({ enum: ITEM_STATUSES, enumName: 'ProposalItemStatus' }) status: string
  @ApiProperty({ type: String, nullable: true }) content: string | null
  @ApiProperty({ type: [String] }) sections: string[]
}

export class ProposalSectionRefDto {
  @ApiProperty() key: string
  @ApiProperty() title: string
}

export class ProposalApplyPreviewDto {
  @ApiProperty({ type: [ProposalApplyPreviewItemDto] }) items: ProposalApplyPreviewItemDto[]
  @ApiProperty({ type: [String], description: '항목들이 걸린 장(미리 고른 값)' }) suggested: string[]
  @ApiProperty({ type: [ProposalSectionRefDto] }) sections: ProposalSectionRefDto[]
  @ApiProperty({ description: '쓰는 중인 장이 있으면 반영할 수 없다' }) writing: boolean
}

export class ProposalApplyFollowupDto {
  @ApiProperty({ type: [String], description: '다시 쓸 장 키' })
  @IsArray()
  @ArrayMaxSize(FOLLOWUP_LIMITS.applySections)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  sections: string[]
  @ApiPropertyOptional({ maxLength: FOLLOWUP_LIMITS.instruction, description: '덧붙일 지시' })
  @IsOptional()
  @IsString()
  @MaxLength(FOLLOWUP_LIMITS.instruction)
  instruction?: string
}

export class ProposalRevisionRefDto {
  @ApiProperty() key: string
  @ApiProperty() revision: number
}

export class ProposalApplyStartedDto {
  @ApiProperty({ type: [String] }) items: string[]
  @ApiProperty({ type: [ProposalRevisionRefDto] }) sections: ProposalRevisionRefDto[]
}

export class ProposalSuggestFollowupDto {
  @ApiProperty({ type: AttachmentUseDto })
  @ValidateNested()
  @Type(() => AttachmentUseDto)
  document: AttachmentUseDto
}

export class ProposalFollowupSuggestionDto {
  @ApiProperty() key: string
  @ApiProperty() text: string
  @ApiProperty({ enum: ITEM_STATUSES, enumName: 'ProposalItemStatus' }) status: string
  @ApiProperty({ type: String, nullable: true }) content: string | null
  @ApiProperty({ type: Number, nullable: true }) page: number | null
  @ApiProperty() quote: string
}

export class ProposalSuggestedDocumentDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() title: string
}

export class ProposalFollowupSuggestionsDto {
  @ApiProperty({ type: ProposalSuggestedDocumentDto }) document: ProposalSuggestedDocumentDto
  @ApiProperty({ type: [ProposalFollowupSuggestionDto] }) suggestions: ProposalFollowupSuggestionDto[]
}

export class ProposalCreateReleaseDto {
  @ApiPropertyOptional({ maxLength: FOLLOWUP_LIMITS.releaseNote })
  @IsOptional()
  @IsString()
  @MaxLength(FOLLOWUP_LIMITS.releaseNote)
  note?: string
  @ApiPropertyOptional({ description: '경고(미확인 가정·미대응 등)를 보고 확정함' })
  @IsOptional()
  @IsBoolean()
  acknowledgedWarnings?: boolean
}

export class ProposalCompareQueryDto {
  @ApiProperty() @Type(() => Number) @IsInt() @Min(1) from: number
  @ApiPropertyOptional({ description: '없으면 지금 초안' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  to?: number
}

export class ProposalCompareSectionDto {
  @ApiProperty() key: string
  @ApiProperty() title: string
  @ApiProperty({ type: Number, nullable: true }) from: number | null
  @ApiProperty({ type: Number, nullable: true }) to: number | null
  @ApiProperty() changed: boolean
}

export class ProposalCompareItemDto {
  @ApiProperty() key: string
  @ApiProperty({ enum: ITEM_STATUSES, enumName: 'ProposalItemStatus' }) from: string
  @ApiProperty({ enum: ITEM_STATUSES, enumName: 'ProposalItemStatus' }) to: string
  @ApiProperty() contentChanged: boolean
}

export class ProposalCompareMatrixDto {
  @ApiProperty() requirementId: string
  @ApiProperty() title: string
  @ApiProperty({ type: String, nullable: true }) from: string | null
  @ApiProperty({ type: String, nullable: true }) to: string | null
}

export class ProposalComparisonDto {
  @ApiProperty({ type: Number, nullable: true }) from: number | null
  @ApiProperty({ type: Number, nullable: true, description: 'null = 지금 초안' }) to: number | null
  @ApiProperty({ type: [ProposalCompareSectionDto] }) sections: ProposalCompareSectionDto[]
  @ApiProperty({ type: [ProposalCompareItemDto] }) items: ProposalCompareItemDto[]
  @ApiProperty({ type: [ProposalCompareMatrixDto] }) matrix: ProposalCompareMatrixDto[]
}
