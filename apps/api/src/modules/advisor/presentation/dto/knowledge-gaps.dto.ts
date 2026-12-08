import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator'
import { DIVISION_CODES } from '../../../../shared/authz/index.js'
import { STAGES, type Stage } from '../../domain/advice.js'
import { TierCountsDto } from './advice-view.dto.js'

export const GAP_WINDOWS = [30, 90, 180, 365] as const

export class KnowledgeGapsQueryDto {
  @ApiPropertyOptional({ enum: GAP_WINDOWS, default: 90, description: '최근 며칠의 끝난 권고' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  @IsIn(GAP_WINDOWS)
  days?: number
  @ApiPropertyOptional({ enum: DIVISION_CODES, enumName: 'DivisionCode' })
  @IsOptional()
  @IsIn(DIVISION_CODES)
  division?: string
  @ApiPropertyOptional({ enum: STAGES, enumName: 'AdviceStage' })
  @IsOptional()
  @IsIn(STAGES)
  stage?: Stage
  @ApiPropertyOptional({
    maxLength: 60,
    description: '관심사 이름·정해야 할 것 검색(띄어쓰기·대소문자 무시)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  q?: string
  @ApiPropertyOptional({ default: 1 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number
  @ApiPropertyOptional({ default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number
}

export class GapDivisionCountDto {
  @ApiProperty({ description: '부문 코드(부문 없는 요청은 NONE)' }) code: string
  @ApiProperty() count: number
}

export class GapStageCountsDto {
  @ApiProperty() presales: number
  @ApiProperty() rfp: number
}

export class GapLinkDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty({ example: 'AI-deadbeef' }) displayId: string
  @ApiProperty({ format: 'date-time' }) finishedAt: string
}

export class ConcernGapDto {
  @ApiProperty({ description: '검색 전 전체 순위(1부터)' }) rank: number
  @ApiProperty({ description: '관심사(같은 표기끼리 묶고 가장 많이 쓴 이름)' }) name: string
  @ApiProperty({ description: '이 관심사가 나온 권고 수' }) requests: number
  @ApiProperty({ description: '그중 사내 기록(ADR·리뷰·평가) 근거가 없던 권고 수' }) gapRequests: number
  @ApiProperty({ description: "'정해야 할 것'으로 남은 권고 수" }) openRequests: number
  @ApiProperty({ type: TierCountsDto, description: '권고마다 그 관심사의 가장 높은 근거 등급 분포' })
  tiers: TierCountsDto
  @ApiProperty({ type: [GapDivisionCountDto] }) divisions: GapDivisionCountDto[]
  @ApiProperty({ type: GapStageCountsDto }) stages: GapStageCountsDto
  @ApiProperty({ format: 'date-time' }) lastSeenAt: string
  @ApiProperty({ type: [String], description: '정해야 할 것 문장(최근 것부터 셋까지)' }) openItems: string[]
  @ApiProperty({ type: [GapLinkDto], description: '열어 볼 수 있는 요청(요청자 본인·감사 권한)' })
  links: GapLinkDto[]
}

export class KnowledgeGapsDto {
  @ApiProperty() days: number
  @ApiProperty({ type: String, nullable: true }) division: string | null
  @ApiProperty({ enum: STAGES, enumName: 'AdviceStage', nullable: true }) stage: Stage | null
  @ApiProperty({ type: [String], nullable: true, description: '볼 수 있는 부문(null = 전체)' })
  scope: string[] | null
  @ApiProperty({ description: '모은 권고 수' }) requests: number
  @ApiProperty({ description: '관심사 수' }) concerns: number
  @ApiProperty({ description: '사내 기록 근거가 한 번도 없던 관심사 수' }) uncovered: number
  @ApiProperty({ type: String, nullable: true, description: '적용한 검색어' }) q: string | null
  @ApiProperty({ description: '검색에 맞는 관심사 수(쪽 나누기 전)' }) total: number
  @ApiProperty({ description: '전체 관심사 중 가장 많이 나온 권고 수(막대 눈금)' }) maxRequests: number
  @ApiProperty() page: number
  @ApiProperty() limit: number
  @ApiProperty({ type: [ConcernGapDto], description: '공백 큰 순서, 이 쪽의 관심사' }) items: ConcernGapDto[]
}
