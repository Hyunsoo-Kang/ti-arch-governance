import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { ARCHITECT_AREAS, DIVISION_CODES } from '../../../../shared/authz/index.js'
import { UserRefDto } from '../../../artifacts/index.js'
import { LEVELS } from '../../../baselines/index.js'
import { ReviewRequestDto } from '../../../reviews/index.js'
import { DISPLAY_STATUSES, PROBLEM_TYPES, STATUSES } from './adr-enums.js'

export class AdrScopeViewDto {
  @ApiProperty({ enum: ['common', 'divisions'] }) kind: string
  @ApiPropertyOptional({ type: [String] }) codes?: string[]
}

export class AdrRefDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
}

export class AdrOptionDto {
  @ApiProperty() no: number
  @ApiProperty() name: string
  @ApiProperty() description: string
  @ApiProperty({ type: [String] }) pros: string[]
  @ApiProperty({ type: [String] }) cons: string[]
}

export class AdrDecisionDto {
  @ApiProperty() optionNo: number
  @ApiProperty() optionName: string
  @ApiProperty() rationale: string
}

export class AdrConsequencesDto {
  @ApiProperty({ type: [String] }) positive: string[]
  @ApiProperty({ type: [String] }) negative: string[]
  @ApiProperty({ type: [String] }) risks: string[]
}

export class AdrGroundDto {
  @ApiProperty({ example: 'BSL-TA-0003@v2 #7' }) citation: string
  @ApiProperty({ enum: ['principle', 'baseline-item'] }) kind: string
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty({ type: Number, nullable: true }) itemNo: number | null
  @ApiProperty() name: string
  @ApiProperty({ type: String, nullable: true }) technology: string | null
  @ApiProperty({ enum: LEVELS, enumName: 'BaselineLevel', nullable: true }) level: string | null
  @ApiProperty({ enum: ['current', 'superseded', 'deprecated'] }) state: string
  @ApiProperty({ type: Number, nullable: true }) latestVersionNo: number | null
}

export class AdrSupersedeDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() title: string
  @ApiProperty() status: string
}

export class AdrCodeTitleDto {
  @ApiProperty() code: string
  @ApiProperty() title: string
}

export class AdrExceptionConflictDto {
  @ApiProperty() citation: string
  @ApiProperty() technology: string
  @ApiProperty({ enum: LEVELS, enumName: 'BaselineLevel' }) level: string
  @ApiProperty() division: string
}

export class AdrExceptionDto {
  @ApiProperty() reason: string
  @ApiProperty({ type: [AdrExceptionConflictDto] }) conflicts: AdrExceptionConflictDto[]
}

export class AdrConflictDto {
  @ApiProperty({ type: AdrRefDto }) technology: AdrRefDto
  @ApiProperty({ example: 'BSL-TA-0003@v2 #7' }) citation: string
  @ApiProperty({ enum: ['prohibited', 'sunset'] }) level: string
  @ApiProperty() versionLabel: string
  @ApiProperty({ enum: DIVISION_CODES, enumName: 'DivisionCode' }) division: string
  @ApiProperty({ example: 'TA · 금융 아키텍트' }) requirement: string
  @ApiProperty({ example: 'BSL-TA-0003', description: '검토자 요건 키. 후보의 meets와 같은 값으로 맞춘다' })
  requirementKey: string
}

export class AdrProblemDto {
  @ApiProperty({ enum: PROBLEM_TYPES }) type: string
  @ApiProperty() message: string
  @ApiProperty({ description: 'false면 경고' }) blocking: boolean
}

export class AdrPermissionsDto {
  @ApiProperty() edit: boolean
  @ApiProperty() requestReview: boolean
  @ApiProperty() takeover: boolean
  @ApiProperty() returnProposal: boolean
  @ApiProperty() manageReview: boolean
  @ApiProperty() decide: boolean
  @ApiProperty() revise: boolean
  @ApiProperty() supersede: boolean
  @ApiProperty() deprecate: boolean
  @ApiProperty() comment: boolean
  @ApiProperty() metadata: boolean
  @ApiProperty() export: boolean
  @ApiProperty() clearNeedsReview: boolean
}

export class AdrVersionDto {
  @ApiProperty({ example: 'ADR-0046' }) code: string
  @ApiProperty() versionNo: number
  @ApiProperty({ example: 'ADR-0046@v2' }) citation: string
  @ApiProperty({ enum: STATUSES, enumName: 'VersionStatus' }) status: string
  @ApiProperty({ enum: DISPLAY_STATUSES }) displayStatus: string
  @ApiProperty({ description: '아키텍트가 넘겨받기 전의 제안' }) proposal: boolean
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' }) area: string
  @ApiProperty() title: string
  @ApiProperty({ type: AdrScopeViewDto }) scope: AdrScopeViewDto
  @ApiProperty() context: string
  @ApiProperty({ type: [String] }) drivers: string[]
  @ApiProperty({ type: [AdrOptionDto] }) options: AdrOptionDto[]
  @ApiProperty({ type: AdrDecisionDto, nullable: true }) decision: AdrDecisionDto | null
  @ApiProperty({ type: AdrConsequencesDto }) consequences: AdrConsequencesDto
  @ApiProperty({ type: [AdrRefDto] }) technologies: AdrRefDto[]
  @ApiProperty({ type: [AdrRefDto] }) systems: AdrRefDto[]
  @ApiProperty({ type: [AdrGroundDto] }) grounds: AdrGroundDto[]
  @ApiProperty({ type: [AdrSupersedeDto] }) supersedes: AdrSupersedeDto[]
  @ApiProperty({ type: AdrCodeTitleDto, nullable: true }) supersededBy: AdrCodeTitleDto | null
  @ApiProperty({ type: AdrExceptionDto, nullable: true }) exception: AdrExceptionDto | null
  @ApiProperty({ type: [AdrConflictDto], description: '작성 중·반려일 때 현재 기준선 대비 어긋남' })
  conformance: AdrConflictDto[]
  @ApiProperty({ type: [AdrProblemDto] }) problems: AdrProblemDto[]
  @ApiProperty() needsReview: boolean
  @ApiProperty({ type: [String] }) needsReviewCauses: string[]
  @ApiProperty({ type: Number, nullable: true }) latestApprovedVersionNo: number | null
  @ApiProperty({ type: UserRefDto }) owner: UserRefDto
  @ApiProperty({ type: UserRefDto }) author: UserRefDto
  @ApiProperty({ type: [UserRefDto] }) editors: UserRefDto[]
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) approvedAt: string | null
  @ApiProperty({ format: 'date-time' }) createdAt: string
  @ApiProperty({ type: ReviewRequestDto, nullable: true }) reviewRequest: ReviewRequestDto | null
  @ApiProperty() unresolvedComments: number
  @ApiProperty() etag: string
  @ApiProperty({ type: AdrPermissionsDto }) permissions: AdrPermissionsDto
}
