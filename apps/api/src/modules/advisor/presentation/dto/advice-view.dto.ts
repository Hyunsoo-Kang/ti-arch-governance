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
}

export class AdviceSectionsDto {
  @ApiProperty({ type: [ClaimDto] }) principles: ClaimDto[]
  @ApiProperty({ type: [ClaimDto] }) technologies: ClaimDto[]
  @ApiProperty({ type: [ClaimDto] }) decisions: ClaimDto[]
  @ApiProperty({ type: [ClaimDto] }) similar: ClaimDto[]
  @ApiProperty({ type: [ClaimDto] }) risks: ClaimDto[]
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
}
