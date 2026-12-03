import { ApiProperty } from '@nestjs/swagger'
import { ARCHITECT_AREAS } from '../../../../shared/authz/index.js'
import { LinkDto, UserRefDto } from '../../../artifacts/index.js'
import { TagDto, TaxonomyTermDto } from '../../../taxonomy/index.js'
import { STATUSES } from './baseline-enums.js'
import { BaselineVersionDto } from './baseline-version.dto.js'

export class BaselineHistoryDto {
  @ApiProperty() versionNo: number
  @ApiProperty({ enum: STATUSES, enumName: 'VersionStatus' }) status: string
  @ApiProperty({ type: UserRefDto }) author: UserRefDto
  @ApiProperty({ type: [UserRefDto] }) approvedBy: UserRefDto[]
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) approvedAt: string | null
  @ApiProperty({ type: [String] }) rejectionReasons: string[]
  @ApiProperty({ format: 'date-time' }) createdAt: string
}

export class BaselineDetailDto {
  @ApiProperty() code: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' }) area: string
  @ApiProperty({ type: UserRefDto }) owner: UserRefDto
  @ApiProperty({ enum: ['active', 'deprecated'] }) lifecycle: string
  @ApiProperty({ type: String, nullable: true }) replacedBy: string | null
  @ApiProperty({ type: BaselineVersionDto }) current: BaselineVersionDto
  @ApiProperty({ type: Number, nullable: true }) openDraftVersionNo: number | null
  @ApiProperty({ type: [BaselineHistoryDto] }) versions: BaselineHistoryDto[]
  @ApiProperty({ type: [LinkDto], description: '이 기준선을 참조하는 산출물(볼 수 있는 것만)' })
  referencedBy: LinkDto[]
  @ApiProperty({ type: [TaxonomyTermDto] }) terms: TaxonomyTermDto[]
  @ApiProperty({ type: [TagDto] }) tags: TagDto[]
  @ApiProperty({ description: '메타데이터 락(PATCH /artifacts/{code}/metadata)' }) etag: string
}
