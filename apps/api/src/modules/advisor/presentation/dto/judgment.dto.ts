import { ApiProperty } from '@nestjs/swagger'

const DIMENSIONS = ['context', 'drivers', 'options', 'rationale', 'consequences', 'grounds']
const VERDICTS = ['compliant', 'noncompliant', 'exception', 'na']

/** ADR 점검 기준표 한 항목(011 US3) */
export class DraftDimensionDto {
  @ApiProperty({ enum: DIMENSIONS, enumName: 'DraftDimensionKey' }) key: string
  @ApiProperty({ description: '0~1 정규화 점수' }) score: number
  @ApiProperty({ description: '판정 신뢰도 0~1' }) confidence: number
  @ApiProperty({ description: '가장 가까운 단계(0부터)' }) level: number
  @ApiProperty({ description: '단계 수' }) levels: number
  @ApiProperty({ description: '그 단계의 기준표 서술' }) explanation: string
  @ApiProperty({ description: '신뢰도가 낮아 사람 확인이 필요함' }) uncertain: boolean
}

export class DraftScoreBoardDto {
  @ApiProperty() model: string
  @ApiProperty({ description: '항목 점수 가중 평균 0~1' }) overall: number
  @ApiProperty({
    type: Number,
    nullable: true,
    description: '인용한 기준선 항목의 채택 수준과 충돌할 확률. 기준선 근거가 없으면 null',
  })
  conflict: number | null
  @ApiProperty() latencyMs: number
  @ApiProperty({ format: 'date-time' }) createdAt: string
  @ApiProperty({ type: [DraftDimensionDto] }) dimensions: DraftDimensionDto[]
}

export class DraftScoresDto {
  @ApiProperty({ type: DraftScoreBoardDto, nullable: true, description: '판정이 꺼졌거나 실패했으면 null' })
  board: DraftScoreBoardDto | null
}

/** 컴플라이언스 사전 판정 제안 하나(011 US4). 판정을 바꾸지 않는다 */
export class ComplianceSuggestionDto {
  @ApiProperty({ example: 'K-1' }) itemKey: string
  @ApiProperty({ enum: VERDICTS, enumName: 'ComplianceSuggestionChoice' }) choice: string
  @ApiProperty() confidence: number
  @ApiProperty({ type: 'object', additionalProperties: { type: 'number' } }) probabilities: Record<
    string,
    number
  >
  @ApiProperty({
    type: Number,
    nullable: true,
    description: '증빙이 답변을 뒷받침할 확률. 증빙이 없으면 null',
  })
  evidenceSupport: number | null
}

export class CompliancePrejudgmentDto {
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) runId: string | null
  @ApiProperty({ type: String, nullable: true }) model: string | null
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) createdAt: string | null
  @ApiProperty({ type: [ComplianceSuggestionDto] }) suggestions: ComplianceSuggestionDto[]
}
