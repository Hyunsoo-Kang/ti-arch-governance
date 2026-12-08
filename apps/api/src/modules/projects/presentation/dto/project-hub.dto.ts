import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsIn, IsOptional, IsString, Length } from 'class-validator'
import { DIVISION_CODES } from '../../../../shared/authz/index.js'
import { PROJECT_PHASES, ProjectDto, ProjectQueryDto } from '../../../taxonomy/index.js'
import { GATE_STATES } from '../../domain/gate-progress.js'
import { HEALTH_LEVELS, SIGNAL_KEYS } from '../../domain/health.js'
import { ACTIVITY_KINDS, PORTFOLIO_SORTS, TECH_LEVELS } from '../../domain/hub-codes.js'

export class HealthSignalDto {
  @ApiProperty({ enum: SIGNAL_KEYS, enumName: 'ProjectSignalKey' }) key: string
  @ApiProperty({ enum: ['risk', 'watch'], enumName: 'ProjectSignalLevel' }) level: string
  @ApiProperty() count: number
  @ApiProperty({ type: [String], description: '근거 항목(게이트·ADR 코드·기술·평가 코드 등)' }) refs: string[]
}

export class ProjectHealthDto {
  @ApiProperty({ enum: HEALTH_LEVELS, enumName: 'ProjectHealthLevel' }) level: string
  @ApiProperty({ type: [HealthSignalDto] }) signals: HealthSignalDto[]
}

export class PeriodProgressDto {
  @ApiProperty({ type: Number, nullable: true, description: '지난 비율 0~100' }) elapsedPct: number | null
  @ApiProperty({ type: Number, nullable: true, description: '종료까지 남은 일수(음수 = 지남)' })
  daysLeft: number | null
  @ApiProperty() overrun: boolean
}

export class NextGateDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty({ enum: GATE_STATES, enumName: 'ProjectGateState' }) state: string
  @ApiProperty({ type: String, format: 'date', nullable: true }) dueOn: string | null
  @ApiProperty() overdue: boolean
}

export class ProjectCountsDto {
  @ApiProperty() adrs: number
  @ApiProperty() reviews: number
  @ApiProperty() assessments: number
  @ApiProperty({ description: '본인 AI 권고 요청(감사 권한은 전부)' }) aiRequests: number
}

export class ProjectSummaryDto {
  @ApiProperty({ type: ProjectHealthDto }) health: ProjectHealthDto
  @ApiProperty({ type: NextGateDto, nullable: true }) nextGate: NextGateDto | null
  @ApiProperty() gatesPassed: number
  @ApiProperty() gatesTotal: number
  @ApiProperty({ type: ProjectCountsDto }) counts: ProjectCountsDto
  @ApiProperty({ type: PeriodProgressDto }) period: PeriodProgressDto
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) lastActivityAt: string | null
}

export class ProjectListItemDto extends ProjectDto {
  @ApiProperty({ type: ProjectSummaryDto }) summary: ProjectSummaryDto
}

export class PhaseFacetDto {
  @ApiProperty() planning: number
  @ApiProperty() analysis: number
  @ApiProperty() design: number
  @ApiProperty() build: number
  @ApiProperty() test: number
  @ApiProperty() transition: number
  @ApiProperty() operation: number
}

export class HealthFacetDto {
  @ApiProperty() risk: number
  @ApiProperty() watch: number
  @ApiProperty() ok: number
}

export class ProjectFacetsDto {
  @ApiProperty({ type: PhaseFacetDto, description: '단계별 수(건강 조건만 적용)' }) phase: PhaseFacetDto
  @ApiProperty({ type: HealthFacetDto, description: '건강별 수(단계 조건만 적용)' }) health: HealthFacetDto
}

export class ProjectPageDto {
  @ApiProperty({ type: [ProjectListItemDto] }) items: ProjectListItemDto[]
  @ApiProperty() total: number
  @ApiProperty() page: number
  @ApiProperty() limit: number
  @ApiProperty({ type: ProjectFacetsDto }) facets: ProjectFacetsDto
}

export class ProjectPortfolioQueryDto extends ProjectQueryDto {
  @ApiPropertyOptional({ enum: PROJECT_PHASES, enumName: 'ProjectPhase' })
  @IsOptional()
  @IsIn(PROJECT_PHASES)
  phase?: (typeof PROJECT_PHASES)[number]

  @ApiPropertyOptional({ enum: HEALTH_LEVELS, enumName: 'ProjectHealthLevel' })
  @IsOptional()
  @IsIn(HEALTH_LEVELS)
  health?: (typeof HEALTH_LEVELS)[number]

  @ApiPropertyOptional({
    enum: PORTFOLIO_SORTS,
    enumName: 'ProjectSort',
    default: 'health',
    description: 'health = 진행 → 위험·주의·양호 → 신호 수 → 가까운 게이트 기한 → 최근 활동',
  })
  @IsOptional()
  @IsIn(PORTFOLIO_SORTS)
  sort?: (typeof PORTFOLIO_SORTS)[number]
}

export class SystemRefLiteDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
}

export class GateReviewRefDto {
  @ApiProperty() code: string
  @ApiProperty() title: string
  @ApiProperty({ type: SystemRefLiteDto }) system: SystemRefLiteDto
  @ApiProperty() status: string
  @ApiProperty({ type: String, nullable: true, enum: ['pass', 'conditional'] }) result: string | null
  @ApiProperty({ description: '영업 진행 모양(지적 내용 없음)' }) progressOnly: boolean
  @ApiProperty() openFindings: number
}

export class GateProgressDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty({ enum: GATE_STATES, enumName: 'ProjectGateState' }) state: string
  @ApiProperty({ type: String, format: 'date', nullable: true }) dueOn: string | null
  @ApiProperty() overdue: boolean
  @ApiProperty({ type: Number, nullable: true }) daysLeft: number | null
  @ApiProperty({ type: [GateReviewRefDto] }) reviews: GateReviewRefDto[]
}

export class DecisionCountsDto {
  @ApiProperty() draft: number
  @ApiProperty() in_review: number
  @ApiProperty() approved: number
  @ApiProperty() rejected: number
  @ApiProperty() superseded: number
  @ApiProperty() deprecated: number
}

export class DecisionItemDto {
  @ApiProperty() code: string
  @ApiProperty() title: string
  @ApiProperty({ type: String, nullable: true }) area: string | null
  @ApiProperty() status: string
  @ApiProperty() needsReview: boolean
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) approvedAt: string | null
  @ApiProperty({ format: 'date-time' }) updatedAt: string
}

export class ProjectDecisionsDto {
  @ApiProperty() total: number
  @ApiProperty({ type: DecisionCountsDto }) counts: DecisionCountsDto
  @ApiProperty({ description: '재검토 필요 현행 ADR 수' }) needsReview: number
  @ApiProperty({ type: [DecisionItemDto], description: '최근 바뀐 순(최대 50)' }) items: DecisionItemDto[]
}

export class TechConformanceDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty({
    type: String,
    nullable: true,
    enum: TECH_LEVELS,
    description: 'null = 기준 없음',
  })
  level: string | null
  @ApiProperty({ type: String, nullable: true, description: '기준선 항목 인용' }) citation: string | null
  @ApiProperty({ type: String, format: 'date', nullable: true }) sunsetOn: string | null
  @ApiProperty({ type: Number, nullable: true, description: '퇴출일까지 남은 일수(음수 = 지남)' })
  sunsetDays: number | null
  @ApiProperty({ type: [String], description: '이 기술을 고른 ADR' }) adrs: string[]
}

export class FindingTallyDto {
  @ApiProperty() open: number
  @ApiProperty() overdue: number
}

export class AssessmentRefDto {
  @ApiProperty() code: string
  @ApiProperty() title: string
  @ApiProperty({ type: SystemRefLiteDto }) system: SystemRefLiteDto
  @ApiProperty() status: string
  @ApiProperty({ type: String, nullable: true, enum: ['compliant', 'partial', 'noncompliant'] })
  grade: string | null
  @ApiProperty({ type: Number, nullable: true }) rate: number | null
  @ApiProperty() noncompliantItems: number
  @ApiProperty() openActions: number
  @ApiProperty() progressOnly: boolean
  @ApiProperty({ format: 'date-time' }) updatedAt: string
}

export class GradeMixDto {
  @ApiProperty() compliant: number
  @ApiProperty() partial: number
  @ApiProperty() noncompliant: number
  @ApiProperty({ description: '승인된 결과 없음' }) pending: number
}

export class ActionDueDto {
  @ApiProperty() assessmentCode: string
  @ApiProperty() no: number
  @ApiProperty({ type: String, nullable: true, description: '영업 진행 모양은 null' }) title: string | null
  @ApiProperty() status: string
  @ApiProperty({ format: 'date' }) dueOn: string
  @ApiProperty() daysLeft: number
  @ApiProperty() overdue: boolean
}

export class ExceptionDueDto {
  @ApiProperty() assessmentCode: string
  @ApiProperty() itemKey: string
  @ApiProperty({ enum: ['adr', 'own'] }) kind: string
  @ApiProperty({ type: String, nullable: true }) adrCode: string | null
  @ApiProperty({ type: String, format: 'date', nullable: true }) expiresOn: string | null
  @ApiProperty() expired: boolean
  @ApiProperty({ type: Number, nullable: true }) daysLeft: number | null
}

export class ProjectComplianceDto {
  @ApiProperty({ type: [AssessmentRefDto] }) assessments: AssessmentRefDto[]
  @ApiProperty({ type: GradeMixDto }) grades: GradeMixDto
  @ApiProperty({ type: [ActionDueDto], description: '열린 시정 조치(기한 순)' }) actions: ActionDueDto[]
  @ApiProperty({ type: [ExceptionDueDto], description: '승인된 예외(만료 순)' }) exceptions: ExceptionDueDto[]
}

export class AiFollowUpCountsDto {
  @ApiProperty() open: number
  @ApiProperty() drafting: number
  @ApiProperty() in_review: number
  @ApiProperty() decided: number
}

export class AiRequestRefDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ enum: ['advice', 'draft_check'] }) kind: string
  @ApiProperty() status: string
  @ApiProperty() summary: string
  @ApiProperty({ format: 'date-time' }) createdAt: string
  @ApiProperty({
    type: AiFollowUpCountsDto,
    nullable: true,
    description: '050 권고 이후 추적: 기술 판정·제안 방향·정해야 할 것의 결정 상태별 수(완료된 권고만)',
  })
  followUp: AiFollowUpCountsDto | null
}

export class ProjectAiDto {
  @ApiProperty() total: number
  @ApiProperty({ type: [AiRequestRefDto] }) items: AiRequestRefDto[]
}

export class ActivityDto {
  @ApiProperty({ format: 'date-time' }) at: string
  @ApiProperty({ enum: ACTIVITY_KINDS, enumName: 'ProjectActivityKind' }) kind: string
  @ApiProperty({ type: String, nullable: true }) code: string | null
  @ApiProperty() title: string
  @ApiProperty({ type: String, nullable: true }) href: string | null
}

export class ProjectOverviewDto {
  @ApiProperty({ type: ProjectDto }) project: ProjectDto
  @ApiProperty({ format: 'date', description: 'KST 오늘' }) today: string
  @ApiProperty({ type: PeriodProgressDto }) period: PeriodProgressDto
  @ApiProperty({ type: ProjectHealthDto }) health: ProjectHealthDto
  @ApiProperty({ type: NextGateDto, nullable: true }) nextGate: NextGateDto | null
  @ApiProperty({ type: [GateProgressDto] }) gates: GateProgressDto[]
  @ApiProperty({ type: ProjectDecisionsDto }) decisions: ProjectDecisionsDto
  @ApiProperty({ type: [TechConformanceDto], description: '금지·퇴출 예정 먼저' })
  technologies: TechConformanceDto[]
  @ApiProperty({ type: FindingTallyDto, description: '리뷰 지적사항' }) findings: FindingTallyDto
  @ApiProperty({ type: ProjectComplianceDto }) compliance: ProjectComplianceDto
  @ApiProperty({ type: ProjectAiDto }) ai: ProjectAiDto
  @ApiProperty({ type: [ActivityDto] }) activity: ActivityDto[]
}

export class MemberCandidateQueryDto {
  @ApiProperty({ enum: DIVISION_CODES, enumName: 'DivisionCode' })
  @IsIn(DIVISION_CODES)
  division: (typeof DIVISION_CODES)[number]

  @ApiProperty({ enum: ['lead', 'pm'] })
  @IsIn(['lead', 'pm'])
  role: 'lead' | 'pm'

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @Length(0, 50)
  q?: string
}

export class MemberCandidateDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty() team: string
  @ApiProperty({ type: String, nullable: true }) jobTitle: string | null
  @ApiProperty({ type: [String], description: '역할(영역): architect:TA 등' }) roles: string[]
}

export class NextProjectCodeQueryDto {
  @ApiProperty({ enum: DIVISION_CODES, enumName: 'DivisionCode' })
  @IsIn(DIVISION_CODES)
  division: (typeof DIVISION_CODES)[number]
}

export class NextProjectCodeDto {
  @ApiProperty({ example: 'FIN-2026-004', description: '부문-연도-일련번호. 비어 있는 다음 번호' })
  code: string
}
