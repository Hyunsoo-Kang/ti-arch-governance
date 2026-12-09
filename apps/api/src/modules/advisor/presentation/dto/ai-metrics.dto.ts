import { ApiProperty } from '@nestjs/swagger'
import { Matches } from 'class-validator'
import { JUDGE_FEATURES } from '../../application/judge-features.js'
import { AiLayoutMetricsDto } from './surface.dto.js'

export class AiMetricsQueryDto {
  @ApiProperty({ format: 'date' }) @Matches(/^\d{4}-\d{2}-\d{2}$/) from: string
  @ApiProperty({ format: 'date' }) @Matches(/^\d{4}-\d{2}-\d{2}$/) to: string
}

export class AiDailyMetricDto {
  @ApiProperty() date: string
  @ApiProperty() requests: number
  @ApiProperty({ type: Number, nullable: true }) verifiedRate: number | null
}

export class AiKindCountDto {
  @ApiProperty() advice: number
  @ApiProperty() draftCheck: number
  @ApiProperty({ description: '054 제안 초안' }) proposal: number
}

export class AiChatMetricsDto {
  @ApiProperty() turns: number
  @ApiProperty() completed: number
  @ApiProperty() stopped: number
  @ApiProperty() failed: number
  @ApiProperty() failureRate: number
  @ApiProperty({ type: Number, nullable: true }) avgVerifiedRate: number | null
  @ApiProperty({ type: Number, nullable: true }) avgMs: number | null
  @ApiProperty({ type: Number, nullable: true }) helpfulRate: number | null
}

export class AiJudgmentFeatureMetricsDto {
  @ApiProperty({ enum: JUDGE_FEATURES }) feature: string
  @ApiProperty() calls: number
  @ApiProperty() failed: number
  @ApiProperty({ type: Number, nullable: true }) avgMs: number | null
  @ApiProperty({ type: Number, nullable: true }) p95Ms: number | null
  @ApiProperty() inputTokens: number
}

export class AiJudgmentMetricsDto {
  @ApiProperty() calls: number
  @ApiProperty() failureRate: number
  @ApiProperty({ type: Number, nullable: true }) p95Ms: number | null
  @ApiProperty() inputTokens: number
  @ApiProperty({ type: [AiJudgmentFeatureMetricsDto] }) byFeature: AiJudgmentFeatureMetricsDto[]
}

export class AiMetricsDto {
  @ApiProperty({ type: AiJudgmentMetricsDto, description: '011 보정 판정 묶음' })
  judgments: AiJudgmentMetricsDto
  @ApiProperty({ type: AiChatMetricsDto, description: '채팅 묶음(008 FR-025)' }) chat: AiChatMetricsDto
  @ApiProperty({ type: () => AiLayoutMetricsDto, description: 'AI 배치 묶음(009 FR-017)' })
  layout: AiLayoutMetricsDto
  @ApiProperty() requests: number
  @ApiProperty({ type: AiKindCountDto }) byKind: AiKindCountDto
  @ApiProperty({ type: 'object', additionalProperties: { type: 'number' } }) failureRateByProvider: Record<
    string,
    number
  >
  @ApiProperty() fallbackRate: number
  @ApiProperty({ type: Number, nullable: true }) verifiedRate: number | null
  @ApiProperty({ type: Number, nullable: true }) helpfulRate: number | null
  @ApiProperty({ type: Number, nullable: true }) conversionRate: number | null
  @ApiProperty({ type: [AiDailyMetricDto] }) daily: AiDailyMetricDto[]
}
