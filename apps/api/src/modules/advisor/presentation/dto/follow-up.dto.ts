import { ApiProperty } from '@nestjs/swagger'
import { FOLLOW_UP_STATES, TRACKED_SECTIONS } from '../../domain/follow-up.js'

export class FollowUpAdrDto {
  @ApiProperty({ example: 'ADR-TA-0012' }) code: string
  @ApiProperty() title: string
  @ApiProperty({ description: '결정됐으면 승인 버전, 아니면 최신 버전' }) versionNo: number
  @ApiProperty({
    enum: ['drafting', 'in_review', 'decided', 'dropped'],
    enumName: 'FollowUpAdrState',
    description: 'dropped = 반려·대체 — 보이지만 결정으로 치지 않는다',
  })
  state: 'drafting' | 'in_review' | 'decided' | 'dropped'
  @ApiProperty({
    enum: ['advice', 'technology'],
    enumName: 'FollowUpVia',
    description: 'advice = 이 권고에서 만든 ADR, technology = 같은 프로젝트에서 같은 기술을 결정한 ADR',
  })
  via: 'advice' | 'technology'
}

export class FollowUpItemDto {
  @ApiProperty({ example: 'G-1' }) key: string
  @ApiProperty({ enum: TRACKED_SECTIONS, enumName: 'FollowUpSection' })
  section: (typeof TRACKED_SECTIONS)[number]
  @ApiProperty() statement: string
  @ApiProperty({ type: String, nullable: true }) concern: string | null
  @ApiProperty({ type: String, nullable: true }) technology: string | null
  @ApiProperty({ enum: FOLLOW_UP_STATES, enumName: 'FollowUpState' }) state: (typeof FOLLOW_UP_STATES)[number]
  @ApiProperty({ type: [FollowUpAdrDto] }) adrs: FollowUpAdrDto[]
}

export class FollowUpCountsDto {
  @ApiProperty() open: number
  @ApiProperty() drafting: number
  @ApiProperty() in_review: number
  @ApiProperty() decided: number
}

export class FollowUpDto {
  @ApiProperty({ type: [FollowUpItemDto] }) items: FollowUpItemDto[]
  @ApiProperty({ type: FollowUpCountsDto }) counts: FollowUpCountsDto
}
