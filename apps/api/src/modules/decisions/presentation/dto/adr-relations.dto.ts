import { ApiProperty } from '@nestjs/swagger'

export class AdrGraphNodeDto {
  @ApiProperty({ description: '산출물 코드 또는 기준선 항목 인용' }) id: string
  @ApiProperty({ enum: ['adr', 'principle', 'baseline-item'] }) kind: 'adr' | 'principle' | 'baseline-item'
  @ApiProperty({ type: String, nullable: true, description: '볼 권한이 없으면 null' }) title: string | null
  @ApiProperty({ type: String, nullable: true }) status: string | null
  @ApiProperty() accessible: boolean
  @ApiProperty() focus: boolean
}

export class AdrGraphEdgeDto {
  @ApiProperty() from: string
  @ApiProperty() to: string
  @ApiProperty({ enum: ['supersedes', 'grounds', 'shares-technology'] })
  kind: 'supersedes' | 'grounds' | 'shares-technology'
}

export class AdrGraphDto {
  @ApiProperty({ type: [AdrGraphNodeDto] }) nodes: AdrGraphNodeDto[]
  @ApiProperty({ type: [AdrGraphEdgeDto] }) edges: AdrGraphEdgeDto[]
}

export class AdrTimelineEventDto {
  @ApiProperty({ format: 'date-time' }) at: string
  @ApiProperty({ enum: ['approved', 'superseded', 'deprecated'] }) kind:
    'approved' | 'superseded' | 'deprecated'
  @ApiProperty() code: string
  @ApiProperty() title: string
  @ApiProperty({ type: Number, nullable: true, description: '승인 사건의 버전' }) versionNo: number | null
  @ApiProperty({ type: String, nullable: true, description: '대체한 ADR 코드' }) by: string | null
}
