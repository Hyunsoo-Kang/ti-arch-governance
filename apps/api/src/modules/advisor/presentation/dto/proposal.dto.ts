import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import { IsIn, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator'
import { FINDING_KINDS, MATRIX_STATUSES, PROPOSAL_LIMITS } from '../../domain/proposal.js'
import { REQUEST_STATUSES } from '../../domain/request.js'
import { ProposalItemDto, ProposalReleaseDto } from './proposal-followup.dto.js'

export class ProposalDocumentDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() title: string
  @ApiProperty() kind: string
  @ApiProperty() revision: number
  @ApiProperty({ enum: ['original', 'masked_text'] }) sendMode: string
}

export class ProposalCitationDto {
  @ApiProperty() ref: string
  @ApiProperty({ enum: ['verified', 'superseded', 'removed'] }) verdict: string
  @ApiProperty({ type: String, nullable: true }) title: string | null
  @ApiProperty({ description: '이 프로젝트·고객사 밖 기록(참고 사례)' }) reference: boolean
}

export class ProposalRequirementDto {
  @ApiProperty() id: string
  @ApiProperty() title: string
  @ApiProperty({ type: Number, nullable: true }) page: number | null
  @ApiProperty() technical: boolean
  @ApiProperty({ enum: ['rfp', 'principle'] }) source: string
  @ApiProperty({
    type: String,
    nullable: true,
    description: '승인된 대응 전략이 있는 요구사항 원칙 인용(061, 예: PRN-TA-0001@v1)',
  })
  response: string | null
}

export class ProposalConcernDto {
  @ApiProperty() key: string
  @ApiProperty() title: string
  @ApiProperty({ type: [String] }) requirementIds: string[]
}

export class ProposalAdrRefDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
}

export class ProposalDecisionDto {
  @ApiProperty() key: string
  @ApiProperty() title: string
  @ApiProperty() decision: string
  @ApiProperty({ type: [String] }) alternatives: string[]
  @ApiProperty() rationale: string
  @ApiProperty({ type: [ProposalCitationDto] }) citations: ProposalCitationDto[]
  @ApiProperty({ type: [ProposalAdrRefDto], description: '060 이 결정에서 만든 ADR 초안' })
  adrs: ProposalAdrRefDto[]
}

export class ProposalAssumptionDto {
  @ApiProperty() key: string
  @ApiProperty() statement: string
}

export class ProposalQuestionDto {
  @ApiProperty() key: string
  @ApiProperty() question: string
  @ApiProperty({ type: [String] }) affects: string[]
}

export class ProposalOutlineDto {
  @ApiProperty() summary: string
  @ApiProperty({ type: [ProposalRequirementDto] }) requirements: ProposalRequirementDto[]
  @ApiProperty({ type: [ProposalConcernDto] }) concerns: ProposalConcernDto[]
  @ApiProperty({ type: [ProposalDecisionDto] }) decisions: ProposalDecisionDto[]
  @ApiProperty({ type: [ProposalAssumptionDto] }) assumptions: ProposalAssumptionDto[]
  @ApiProperty({ type: [ProposalQuestionDto] }) questions: ProposalQuestionDto[]
}

export class ProposalTechnologyDto {
  @ApiProperty() name: string
  @ApiPropertyOptional() version?: string
}

export class ProposalSectionDto {
  @ApiProperty() key: string
  @ApiProperty() position: number
  @ApiProperty() revision: number
  @ApiProperty() title: string
  @ApiProperty({ description: '마크다운. 인용 토큰 ⟦…⟧이 들어 있다' }) body: string
  @ApiProperty({ enum: ['writing', 'ready', 'failed'] }) status: string
  @ApiProperty({ type: String, nullable: true }) failure: string | null
  @ApiProperty({ type: String, nullable: true }) instruction: string | null
  @ApiProperty({ type: [String] }) requirementIds: string[]
  @ApiProperty({ type: [ProposalTechnologyDto] }) technologies: ProposalTechnologyDto[]
  @ApiProperty({ type: [ProposalCitationDto] }) citations: ProposalCitationDto[]
  @ApiProperty({ description: '다시 쓰기가 실패해 앞 판을 보여 주는지' }) fallback: boolean
  @ApiProperty({ type: String, format: 'date-time' }) createdAt: string
}

export class ProposalMatrixRowDto {
  @ApiProperty() requirementId: string
  @ApiProperty() title: string
  @ApiProperty({ enum: MATRIX_STATUSES }) status: string
  @ApiProperty({ type: String, nullable: true }) sectionKey: string | null
  @ApiProperty() note: string
}

export class ProposalMatrixCountsDto {
  @ApiProperty() met: number
  @ApiProperty() partial: number
  @ApiProperty() unmet: number
  @ApiProperty({ name: 'out_of_scope' }) out_of_scope: number
}

export class ProposalFindingDto {
  @ApiProperty() key: string
  @ApiProperty({ enum: FINDING_KINDS }) kind: string
  @ApiProperty({ type: String, nullable: true }) sectionKey: string | null
  @ApiProperty({ type: String, nullable: true }) quote: string | null
  @ApiProperty() message: string
  @ApiProperty({ type: String, nullable: true }) citation: string | null
  @ApiProperty({ type: String, nullable: true }) exceptionAdr: string | null
}

export class ProposalViewDto {
  @ApiProperty({ format: 'uuid' }) requestId: string
  @ApiProperty({ enum: REQUEST_STATUSES }) status: string
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) projectId: string | null
  @ApiProperty({ type: String, nullable: true }) projectKey: string | null
  @ApiProperty({ type: String, nullable: true }) projectName: string | null
  @ApiProperty() strategyNote: string
  @ApiProperty({ type: [ProposalDocumentDto] }) documents: ProposalDocumentDto[]
  @ApiProperty({ type: ProposalOutlineDto, nullable: true }) outline: ProposalOutlineDto | null
  @ApiProperty({ type: [ProposalSectionDto] }) sections: ProposalSectionDto[]
  @ApiProperty({ type: [ProposalMatrixRowDto] }) matrix: ProposalMatrixRowDto[]
  @ApiProperty({ type: ProposalMatrixCountsDto }) matrixCounts: ProposalMatrixCountsDto
  @ApiProperty({ type: [ProposalFindingDto] }) findings: ProposalFindingDto[]
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) checkedAt: string | null
  @ApiProperty({ type: [ProposalItemDto], description: '056 가정·질문 상태' }) items: ProposalItemDto[]
  @ApiProperty({ description: '056 반영 대기 항목 수' }) pendingCount: number
  @ApiProperty({ type: [ProposalReleaseDto], description: '056 확정판(최신 먼저)' })
  releases: ProposalReleaseDto[]
  @ApiProperty({ type: ProposalReleaseDto, nullable: true, description: '확정판을 보고 있으면 그 판' })
  release: ProposalReleaseDto | null
  @ApiProperty({ description: '장을 다시 쓸 수 있는지(확정판 보기는 늘 false)' }) canRewrite: boolean
  @ApiProperty({ description: '060 결정을 ADR 초안으로 옮길 수 있는가(확정판 있음, ADR 작성 권한)' })
  canDraftAdr: boolean
}

export class ProposalViewQueryDto {
  @ApiPropertyOptional({ description: '056 확정판 번호(없으면 지금 초안)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  release?: number
}

export class RewriteSectionDto {
  @ApiPropertyOptional({ maxLength: PROPOSAL_LIMITS.instruction, description: '고쳐 쓸 방향' })
  @IsOptional()
  @IsString()
  @MaxLength(PROPOSAL_LIMITS.instruction)
  instruction?: string
}

export class RewriteStartedDto {
  @ApiProperty() key: string
  @ApiProperty() revision: number
}

export const EXPORT_FORMATS = ['md', 'csv'] as const

export class ExportQueryDto {
  @ApiProperty({ enum: EXPORT_FORMATS }) @IsIn(EXPORT_FORMATS) format: (typeof EXPORT_FORMATS)[number]
  @ApiPropertyOptional({ description: '장 하나만(md)' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  section?: string
  @ApiPropertyOptional({ description: '056 확정판 번호' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  release?: number
}
