import { ApiProperty } from '@nestjs/swagger'
import { ARCHITECT_AREAS } from '../../../../shared/authz/index.js'
import { LinkDto, UserRefDto } from '../../../artifacts/index.js'
import { ProjectRefDto, TagDto, TaxonomyTermDto } from '../../../taxonomy/index.js'
import { DISPLAY_STATUSES, STATUSES } from './adr-enums.js'
import { AdrCodeTitleDto, AdrRefDto, AdrScopeViewDto, AdrVersionDto } from './adr-version.dto.js'

export class AdrHistoryDto {
  @ApiProperty() versionNo: number
  @ApiProperty({ enum: STATUSES, enumName: 'VersionStatus' }) status: string
  @ApiProperty({ type: UserRefDto }) author: UserRefDto
  @ApiProperty({ type: [UserRefDto] }) approvedBy: UserRefDto[]
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) approvedAt: string | null
  @ApiProperty({ type: [String] }) rejectionReasons: string[]
  @ApiProperty({ format: 'date-time' }) createdAt: string
}

export class AdrDetailDto {
  @ApiProperty() code: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' }) area: string
  @ApiProperty({ type: UserRefDto }) owner: UserRefDto
  @ApiProperty({ type: ProjectRefDto, nullable: true }) project: ProjectRefDto | null
  @ApiProperty({ enum: ['active', 'deprecated'] }) lifecycle: string
  @ApiProperty({ type: String, nullable: true, description: '이 ADR을 대체한 ADR' }) supersededBy:
    string | null
  @ApiProperty({ type: [AdrCodeTitleDto], description: '이 ADR이 대체한 ADR' })
  supersededByOthers: AdrCodeTitleDto[]
  @ApiProperty({ type: AdrVersionDto }) current: AdrVersionDto
  @ApiProperty({ type: Number, nullable: true }) openDraftVersionNo: number | null
  @ApiProperty({ type: [AdrHistoryDto] }) versions: AdrHistoryDto[]
  @ApiProperty({ type: [LinkDto] }) referencedBy: LinkDto[]
  @ApiProperty({ type: [TaxonomyTermDto] }) terms: TaxonomyTermDto[]
  @ApiProperty({ type: [TagDto] }) tags: TagDto[]
  @ApiProperty() etag: string
}

export class AdrSummaryDto {
  @ApiProperty() code: string
  @ApiProperty() title: string
  @ApiProperty({ enum: DISPLAY_STATUSES }) status: string
  @ApiProperty({ type: String, nullable: true }) supersededBy: string | null
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' }) architectArea: string
  @ApiProperty({ type: AdrScopeViewDto }) scope: AdrScopeViewDto
  @ApiProperty({ type: String, nullable: true, description: '결정 대안 이름' }) decision: string | null
  @ApiProperty({ type: [AdrRefDto] }) systems: AdrRefDto[]
  @ApiProperty({ type: [AdrRefDto] }) technologies: AdrRefDto[]
  @ApiProperty() needsReview: boolean
  @ApiProperty() hasException: boolean
  @ApiProperty({ type: ProjectRefDto, nullable: true }) project: ProjectRefDto | null
  @ApiProperty({ format: 'date-time' }) updatedAt: string
}

export class AdrPageDto {
  @ApiProperty({ type: [AdrSummaryDto] }) items: AdrSummaryDto[]
  @ApiProperty() total: number
  @ApiProperty() page: number
  @ApiProperty() limit: number
}
