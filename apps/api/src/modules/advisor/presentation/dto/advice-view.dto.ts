import {
  ASSUMPTION_STATUSES,
  type AssumptionStatus,
  type CoverageLevel,
  EXPERIENCE_LEVELS,
  type ExperienceLevel,
  type Tier,
  TIERS,
} from '../../domain/advice.js'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'

export class SupportDto {
  @ApiProperty({ description: '인용 내용이 주장을 뒷받침할 확률(0~1)' }) probability: number
  @ApiProperty({ enum: ['supported', 'check', 'weak'], enumName: 'SupportLevel' }) level:
    'supported' | 'check' | 'weak'
  @ApiProperty({ description: '판정 모델 판' }) model: string
}

export class SupportSummaryDto {
  @ApiProperty({ description: '판정한 주장 수' }) judged: number
  @ApiProperty({ description: '근거 약함' }) weak: number
  @ApiProperty({ description: '확인 필요' }) check: number
}

export class ClaimCitationDto {
  @ApiProperty({ example: 'BSL-TA-0003@v2 #7' }) ref: string
  @ApiProperty({ enum: ['verified', 'superseded'] }) verdict: 'verified' | 'superseded'
  @ApiProperty({ type: Number, nullable: true }) currentVersionNo: number | null
  @ApiProperty({ type: String, nullable: true }) title: string | null
  @ApiProperty({ type: Number, nullable: true, description: '011 뒷받침 확률(판정 없으면 null)' })
  support: number | null
}

export class BaselineVerdictDto {
  @ApiProperty({ enum: ['standard', 'allowed', 'assess', 'sunset', 'sunset_overdue', 'forbidden'] })
  status: string
  @ApiProperty({ type: String, nullable: true }) item: string | null
  @ApiPropertyOptional({ description: '판정한 기준선 항목이 덮는 버전(예: "8 이하")' }) versions?: string
  @ApiPropertyOptional({ description: '버전 없이 판정했는데 버전마다 판정이 다르다' })
  versionUnclear?: boolean
}

export class SourceRefDto {
  @ApiProperty() attachmentId: string
  @ApiProperty() page: number
}

export class ClaimScopeDto {
  @ApiProperty() divisionCode: string
  @ApiProperty({ type: String, nullable: true }) projectCode: string | null
}

export class ClaimTechnologyDto {
  @ApiProperty({ type: String, nullable: true }) id: string | null
  @ApiProperty() name: string
  @ApiPropertyOptional({ type: String, nullable: true, description: '권하거나 피하는 버전' })
  version?: string | null
}

export class ClaimDto {
  @ApiProperty({ example: 'T-1' }) key: string
  @ApiProperty() statement: string
  @ApiProperty() rationale: string
  @ApiProperty({ enum: ['high', 'medium', 'low'] }) confidence: string
  @ApiPropertyOptional({ enum: ['recommend', 'avoid', 'consider'] }) stance?: string
  @ApiPropertyOptional({ type: ClaimTechnologyDto }) technology?: ClaimTechnologyDto
  @ApiPropertyOptional({ enum: ['baseline', 'ai_opinion'] }) basis?: string
  @ApiPropertyOptional({ type: BaselineVerdictDto, nullable: true })
  baselineVerdict?: BaselineVerdictDto | null
  @ApiProperty() conflict: boolean
  @ApiPropertyOptional({ type: ClaimScopeDto, nullable: true }) scope?: ClaimScopeDto | null
  @ApiProperty({ type: [ClaimCitationDto] }) citations: ClaimCitationDto[]
  @ApiProperty() removedCount: number
  @ApiProperty() changedSince: boolean
  @ApiProperty({ type: [SourceRefDto] }) sourceRefs: SourceRefDto[]
  @ApiProperty() grounded: boolean
  @ApiProperty({ type: SupportDto, nullable: true, description: '011 인용 뒷받침(판정 없으면 null)' })
  support: SupportDto | null
  @ApiPropertyOptional({ enum: TIERS, enumName: 'GroundTier', description: '047 근거 등급(시스템 판정)' })
  tier?: Tier
  @ApiPropertyOptional({ description: '047 관심사' }) concern?: string
  @ApiPropertyOptional({ type: [String], description: '047 시스템이 붙인 공개 정보(기술 동향·서버 구성)' })
  facts?: string[]
  @ApiPropertyOptional({ type: [String], description: '047 제안 방향 장점' }) pros?: string[]
  @ApiPropertyOptional({ type: [String], description: '047 제안 방향 단점' }) cons?: string[]
}

export class AdviceSectionsDto {
  @ApiProperty({ type: [ClaimDto] }) principles: ClaimDto[]
  @ApiProperty({ type: [ClaimDto] }) technologies: ClaimDto[]
  @ApiProperty({ type: [ClaimDto] }) decisions: ClaimDto[]
  @ApiProperty({ type: [ClaimDto] }) similar: ClaimDto[]
  @ApiProperty({ type: [ClaimDto] }) risks: ClaimDto[]
  @ApiProperty({ type: [ClaimDto] }) current: ClaimDto[]
  @ApiProperty({ type: [ClaimDto] }) directions: ClaimDto[]
  @ApiProperty({ type: [ClaimDto] }) questions: ClaimDto[]
  @ApiProperty({ type: [ClaimDto] }) assumptions: ClaimDto[]
  @ApiProperty({ type: [ClaimDto] }) gaps: ClaimDto[]
}

export class TierCountsDto {
  @ApiProperty() internal: number
  @ApiProperty() standard: number
  @ApiProperty() reference: number
  @ApiProperty() material: number
  @ApiProperty() general: number
}

export class CoverageDto {
  @ApiProperty({ type: TierCountsDto, description: '등급별 사실 주장 수(질문·가정·빈칸 제외)' })
  counts: TierCountsDto
  @ApiProperty({
    enum: ['grounded', 'thin', 'none'],
    enumName: 'CoverageLevel',
    description: 'grounded 사내 기록 있음 · thin 기준·공개 정보만 · none 회사·공개 근거 없음',
  })
  level: CoverageLevel
}

export class ConcernDto {
  @ApiProperty() name: string
  @ApiProperty({ enum: TIERS, enumName: 'GroundTier', description: '그 관심사의 가장 높은 근거 등급' })
  tier: Tier
  @ApiProperty({ type: [String] }) claimKeys: string[]
  @ApiProperty({ description: '빈칸이 있는 관심사' }) gap: boolean
}

export class ExperienceDto {
  @ApiProperty({
    enum: EXPERIENCE_LEVELS,
    enumName: 'ExperienceLevel',
    description: 'familiar 해 본 유형 · partial 일부만 · new 처음(사내 기록이 있는 관심사 없음)',
  })
  level: ExperienceLevel
  @ApiProperty({ type: [String], description: '사내 기록이 있는 관심사(현행 시스템 제외)' }) known: string[]
  @ApiProperty({ type: [String], description: '사내 기록이 없는 관심사' }) unknown: string[]
  @ApiProperty({ description: '사내 기록으로 뒷받침된 비슷한 사례 수' }) similar: number
}

export class AssumptionCheckDto {
  @ApiProperty({ example: 'A-1' }) key: string
  @ApiProperty({ description: '사전영업의 가정 문장' }) statement: string
  @ApiProperty({ enum: ASSUMPTION_STATUSES, enumName: 'AssumptionStatus' }) status: AssumptionStatus
  @ApiProperty() note: string
}

export class AdviceViewDto {
  @ApiProperty() summary: string
  @ApiProperty({ type: String, nullable: true }) scopeNote: string | null
  @ApiProperty() noVerifiedGrounds: boolean
  @ApiProperty() citationTotal: number
  @ApiProperty() citationVerified: number
  @ApiProperty() citationRemoved: number
  @ApiProperty({
    type: SupportSummaryDto,
    nullable: true,
    description: '011 인용 뒷받침 요약(판정 없으면 null)',
  })
  support: SupportSummaryDto | null
  @ApiProperty({ type: AdviceSectionsDto }) sections: AdviceSectionsDto
  @ApiProperty({ type: CoverageDto }) coverage: CoverageDto
  @ApiProperty({ type: [ConcernDto] }) concerns: ConcernDto[]
  @ApiProperty({ type: ExperienceDto, description: '047 해 본 유형인가' }) experience: ExperienceDto
  @ApiProperty({ type: [AssumptionCheckDto], description: '047 이어간 사전영업 가정 대조' })
  assumptionChecks: AssumptionCheckDto[]
}
