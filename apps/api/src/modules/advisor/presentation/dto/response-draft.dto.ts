import { ApiProperty } from '@nestjs/swagger'

export class ResponseDraftRowDto {
  @ApiProperty() title: string
  @ApiProperty() detail: string
}

export class ResponseDraftRiskDto {
  @ApiProperty() risk: string
  @ApiProperty() mitigation: string
}

export class ResponseDraftDto {
  @ApiProperty({ description: '대응 목표(비었을 수 있음)' }) goal: string
  @ApiProperty({ type: [ResponseDraftRowDto] }) strategies: ResponseDraftRowDto[]
  @ApiProperty({ type: [ResponseDraftRowDto] }) tasks: ResponseDraftRowDto[]
  @ApiProperty({ type: [ResponseDraftRiskDto] }) risks: ResponseDraftRiskDto[]
  @ApiProperty({ type: [String], description: 'AI가 기댄 가정·확인할 점(편집 칸에 넣지 않는다)' })
  notes: string[]
  @ApiProperty() model: string
  @ApiProperty({ description: '같은 고객사의 승인된 대응 전략을 참고로 준 수' }) examples: number
}
