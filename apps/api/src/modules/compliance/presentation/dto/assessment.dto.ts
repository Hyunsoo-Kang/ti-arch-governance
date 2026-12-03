import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { ARCHITECT_AREAS } from '../../../../shared/authz/index.js'
import { UserRefDto } from '../../../artifacts/index.js'
import { JUDGMENTS, SELF_ANSWERS } from '../../domain/cmp-body.js'
import { GRADES } from '../../domain/score.js'
import { ASSESSMENT_STAGES } from '../../domain/stage.js'
import { CitationViewDto, CmpGroundDto, CmpLinkDto, ScoreDto } from './common.dto.js'
import { ApprovalLineDto } from './template.dto.js'

export class SelfCheckViewDto {
  @ApiProperty({ type: String, enum: SELF_ANSWERS, nullable: true }) answer: string | null
  @ApiProperty() note: string
  @ApiProperty({ type: [CmpLinkDto] }) links: CmpLinkDto[]
  @ApiProperty({ type: [CitationViewDto] }) citations: CitationViewDto[]
}

export class JudgmentViewDto {
  @ApiProperty({ type: String, enum: JUDGMENTS, nullable: true }) value: string | null
  @ApiProperty() note: string
  @ApiProperty({ type: [CitationViewDto] }) citations: CitationViewDto[]
}

export class ExceptionViewDto {
  @ApiProperty({ enum: ['adr', 'own'] }) kind: string
  @ApiPropertyOptional({ description: 'ADR-0046@v2' }) adr?: string
  @ApiPropertyOptional() reason?: string
  @ApiPropertyOptional({ format: 'date' }) expiresOn?: string
}

export class PrefillDto {
  @ApiProperty() from: string
  @ApiProperty() expired: boolean
}

export class CmpTechnologyRefDto {
  @ApiProperty() id: string
  @ApiProperty() name: string
}

export class AssessmentItemDto {
  @ApiProperty() key: string
  @ApiProperty({ enum: ['template', 'baseline'] }) kind: string
  @ApiProperty() question: string
  @ApiProperty({ type: String, nullable: true }) guide: string | null
  @ApiProperty() required: boolean
  @ApiProperty() evidenceRequired: boolean
  @ApiProperty({ type: String, enum: ARCHITECT_AREAS, nullable: true }) area: string | null
  @ApiProperty({ type: [CmpGroundDto] }) grounds: CmpGroundDto[]
  @ApiProperty({ type: CmpTechnologyRefDto, nullable: true }) technology: CmpTechnologyRefDto | null
  @ApiProperty({ type: String, enum: ['prohibited', 'sunset'], nullable: true }) level: string | null
  @ApiProperty({ type: String, nullable: true }) versionLabel: string | null
  @ApiProperty({ type: String, nullable: true, description: '예외 후보 ADR-0046@v2' }) adrCandidate:
    string | null
  @ApiProperty({ type: SelfCheckViewDto }) self: SelfCheckViewDto
  @ApiProperty({ type: JudgmentViewDto }) judgment: JudgmentViewDto
  @ApiProperty({ type: ExceptionViewDto, nullable: true }) exception: ExceptionViewDto | null
  @ApiProperty() differs: boolean
  @ApiProperty() groundChanged: boolean
  @ApiProperty({ type: PrefillDto, nullable: true }) prefill: PrefillDto | null
}

export class AssessmentTechnologyDto {
  @ApiProperty() id: string
  @ApiProperty() name: string
  @ApiProperty({ enum: ['adr', 'review', 'manual'] }) source: string
  @ApiProperty({ type: String, nullable: true }) from: string | null
}

export class RemovedTechnologyDto {
  @ApiProperty() id: string
  @ApiProperty() name: string
  @ApiProperty() reason: string
}

export class TemplateRefDto {
  @ApiProperty() id: string
  @ApiProperty() name: string
  @ApiProperty() versionNo: number
}

export class SelfCheckStateDto {
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) submittedAt: string | null
  @ApiProperty({ type: UserRefDto, nullable: true }) submittedBy: UserRefDto | null
  @ApiProperty() byArchitect: boolean
  @ApiProperty({ description: '자가 점검 담당이 있어 제출이 필요한지' }) required: boolean
}

export class EditableDto {
  @ApiProperty() selfCheck: boolean
  @ApiProperty() judgment: boolean
}

export class AssessmentVersionDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() status: string
  @ApiProperty() title: string
  @ApiProperty() citation: string
  @ApiProperty({ type: [AssessmentItemDto] }) items: AssessmentItemDto[]
  @ApiProperty({ type: [AssessmentTechnologyDto] }) technologies: AssessmentTechnologyDto[]
  @ApiProperty({ type: [RemovedTechnologyDto] }) removedTechnologies: RemovedTechnologyDto[]
  @ApiProperty({ type: TemplateRefDto }) template: TemplateRefDto
  @ApiProperty({ type: ApprovalLineDto }) approvalLine: ApprovalLineDto
  @ApiProperty({ type: SelfCheckStateDto }) selfCheck: SelfCheckStateDto
  @ApiProperty({ type: ScoreDto }) score: ScoreDto
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) needsReviewSince: string | null
  @ApiProperty({ type: [String] }) needsReviewCauses: string[]
  @ApiProperty() etag: string
  @ApiProperty({ type: EditableDto }) editable: EditableDto
}

export class CmpStageProgressDto {
  @ApiProperty() order: number
  @ApiProperty() name: string
  @ApiProperty({ type: String, enum: ARCHITECT_AREAS, nullable: true }) area: string | null
  @ApiProperty({ type: UserRefDto, nullable: true }) reviewer: UserRefDto | null
  @ApiProperty({ enum: ['pending', 'approved', 'rejected', 'waiting'] }) decision: string
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) decidedAt: string | null
  @ApiPropertyOptional({ type: String, nullable: true, description: '결재 의견(전체 열람자에게만)' })
  comment?: string | null
}

export class ProgressSystemDto {
  @ApiProperty() id: string
  @ApiProperty() name: string
  @ApiProperty() division: string
  @ApiProperty({ type: String, nullable: true, description: '병합 전 이름' }) originalName: string | null
}

export class ProgressCampaignDto {
  @ApiProperty() id: string
  @ApiProperty() name: string
  @ApiProperty({ format: 'date' }) dueOn: string
}

export class ActionCountsDto {
  @ApiProperty() open: number
  @ApiProperty() total: number
}

export class AssessmentProgressDto {
  @ApiProperty() code: string
  @ApiProperty() title: string
  @ApiProperty() versionNo: number
  @ApiProperty({ type: ProgressSystemDto }) system: ProgressSystemDto
  @ApiProperty({ type: ProgressCampaignDto, nullable: true, description: 'null = 수시' })
  campaign: ProgressCampaignDto | null
  @ApiProperty({ enum: ASSESSMENT_STAGES }) stage: string
  @ApiProperty({ type: Number, nullable: true }) currentStage: number | null
  @ApiProperty() stageCount: number
  @ApiProperty({ type: [CmpStageProgressDto] }) stages: CmpStageProgressDto[]
  @ApiProperty({ type: Number, nullable: true }) rate: number | null
  @ApiProperty({ type: String, enum: GRADES, nullable: true }) grade: string | null
  @ApiProperty() exceptionCount: number
  @ApiProperty() needsReview: boolean
  @ApiProperty() overdue: boolean
  @ApiProperty({ type: ActionCountsDto }) actionCounts: ActionCountsDto
  @ApiProperty({ description: '시정 완료(FR-036)' }) actionsDone: boolean
  @ApiProperty({ format: 'date-time' }) updatedAt: string
}

export class ExceptionRowDto {
  @ApiProperty() assessmentCode: string
  @ApiProperty({ type: Number, nullable: true }) versionNo: number | null
  @ApiProperty() itemKey: string
  @ApiProperty({ enum: ['adr', 'own'] }) kind: string
  @ApiProperty({ type: String, nullable: true }) adr: string | null
  @ApiProperty({ type: String, nullable: true, description: '영업 응답에는 없음' }) reason: string | null
  @ApiProperty({ type: String, format: 'date', nullable: true }) expiresOn: string | null
  @ApiProperty() valid: boolean
  @ApiProperty() expiringSoon: boolean
}

export class VersionSummaryDto {
  @ApiProperty() versionNo: number
  @ApiProperty() status: string
  @ApiProperty({ type: String, nullable: true }) approvedAt: string | null
}

export class AssessmentPermissionsDto {
  @ApiProperty() selfCheck: boolean
  @ApiProperty() judge: boolean
  @ApiProperty() request: boolean
  @ApiProperty() manageRequest: boolean
  @ApiProperty() decide: boolean
  @ApiProperty() addAction: boolean
  @ApiProperty() revise: boolean
  @ApiProperty() discard: boolean
  @ApiProperty() reassign: boolean
  @ApiProperty() clearNeedsReview: boolean
  @ApiProperty() export: boolean
}

export class AssessmentDetailDto extends AssessmentProgressDto {
  @ApiProperty({ enum: ['detail', 'progress'] }) kind: string
  @ApiPropertyOptional({ type: UserRefDto }) assessor?: UserRefDto
  @ApiPropertyOptional({ type: UserRefDto, nullable: true }) selfChecker?: UserRefDto | null
  @ApiPropertyOptional({ type: AssessmentVersionDto }) version?: AssessmentVersionDto
  @ApiPropertyOptional() latestVersionNo?: number
  @ApiPropertyOptional({ type: [VersionSummaryDto] }) versions?: VersionSummaryDto[]
  @ApiPropertyOptional({ type: [ExceptionRowDto] }) exceptions?: ExceptionRowDto[]
  @ApiPropertyOptional({ type: AssessmentPermissionsDto }) permissions?: AssessmentPermissionsDto
}
