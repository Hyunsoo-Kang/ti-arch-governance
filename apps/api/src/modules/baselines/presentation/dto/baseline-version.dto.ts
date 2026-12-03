import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { ARCHITECT_AREAS } from '../../../../shared/authz/index.js'
import { UserRefDto } from '../../../artifacts/index.js'
import { ReviewRequestDto } from '../../../reviews/index.js'
import { TechnologyRelationDto } from '../../../taxonomy/index.js'
import { LEVELS } from '../../domain/baseline-body.js'
import { PROBLEM_TYPES, STATUSES } from './baseline-enums.js'

export class ScopeViewDto {
  @ApiProperty({ enum: ['common', 'divisions'] }) kind: string
  @ApiPropertyOptional({ type: [String] }) codes?: string[]
}

export class TechnologyBriefDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() name: string
  @ApiProperty({ type: [String] }) aliases: string[]
  @ApiProperty({ type: [TechnologyRelationDto], description: '기술 간 관계(FR-034)' })
  relations: TechnologyRelationDto[]
}

export class CategoryParentDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() code: string
  @ApiProperty() label: string
}

/** 항목의 소분류와 대분류(FR-031) */
export class ItemCategoryDto {
  @ApiProperty({ format: 'uuid' }) id: string
  @ApiProperty() scheme: string
  @ApiProperty() code: string
  @ApiProperty() label: string
  @ApiProperty() active: boolean
  @ApiProperty({ type: CategoryParentDto, nullable: true }) parent: CategoryParentDto | null
}

/** 항목 스펙 값(FR-033) */
export class SpecDto {
  @ApiProperty({ type: String, nullable: true, description: '틀 칸 키. null = 자유 칸' }) key: string | null
  @ApiProperty() label: string
  @ApiProperty({ enum: ['text', 'number', 'select', 'boolean', 'date'], enumName: 'SpecType' }) type: string
  @ApiProperty({ type: String, nullable: true }) unit: string | null
  @ApiProperty({ enum: ['min', 'max'], enumName: 'SpecBound', nullable: true }) bound: string | null
  @ApiProperty() value: string
  @ApiProperty({ example: 'vCPU ≥ 4' }) display: string
}

export class ItemOverrideDto {
  @ApiProperty() citation: string
  @ApiProperty({ enum: LEVELS, enumName: 'BaselineLevel' }) level: string
  @ApiProperty() versionLabel: string
}

export class ItemDto {
  @ApiProperty() no: number
  @ApiProperty({ type: TechnologyBriefDto }) technology: TechnologyBriefDto
  @ApiProperty({ type: ItemCategoryDto }) category: ItemCategoryDto
  @ApiProperty({ type: [SpecDto] }) specs: SpecDto[]
  @ApiProperty({ type: String, nullable: true }) minVersion: string | null
  @ApiProperty({ type: String, nullable: true }) maxVersion: string | null
  @ApiProperty({ example: '17 이상' }) versionLabel: string
  @ApiProperty({ enum: LEVELS, enumName: 'BaselineLevel' }) level: string
  @ApiProperty({ type: String, nullable: true, format: 'date' }) sunsetOn: string | null
  @ApiProperty() sunsetPassed: boolean
  @ApiProperty() description: string
  @ApiProperty({ type: Number, nullable: true }) replacementNo: number | null
  @ApiProperty({ example: 'BSL-TA-0003@v2 #7 PostgreSQL' }) citation: string
  @ApiProperty({ enum: ['own', 'inherited', 'overridden', 'added'] }) origin: string
  @ApiProperty({ type: ItemOverrideDto, nullable: true }) overrides: ItemOverrideDto | null
  @ApiProperty({ description: '해결 안 된 항목 댓글 수' }) commentCount: number
}

export class ReferenceDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() name: string
  @ApiProperty() citation: string
  @ApiProperty({ type: Number, nullable: true }) latestVersionNo: number | null
  @ApiProperty({ enum: ['current', 'superseded', 'deprecated'] }) state: string
}

export class ReadinessProblemDto {
  @ApiProperty({ enum: PROBLEM_TYPES }) type: string
  @ApiProperty() message: string
  @ApiProperty({ type: [Number] }) itemNos: number[]
  @ApiProperty({ description: 'false면 경고' }) blocking: boolean
}

export class BaselinePermissionsDto {
  @ApiProperty() edit: boolean
  @ApiProperty() requestReview: boolean
  @ApiProperty() manageReview: boolean
  @ApiProperty() decide: boolean
  @ApiProperty() revise: boolean
  @ApiProperty() deprecate: boolean
  @ApiProperty() comment: boolean
  @ApiProperty() metadata: boolean
  @ApiProperty() export: boolean
  @ApiProperty() clearNeedsReview: boolean
}

export class BaselineVersionDto {
  @ApiProperty({ example: 'BSL-TA-0003' }) code: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' }) area: string
  @ApiProperty() versionNo: number
  @ApiProperty({ example: 'BSL-TA-0003@v2' }) citation: string
  @ApiProperty({ enum: STATUSES, enumName: 'VersionStatus' }) status: string
  @ApiProperty() name: string
  @ApiProperty() overview: string
  @ApiProperty({ type: ScopeViewDto }) scope: ScopeViewDto
  @ApiProperty({ type: [ItemDto], description: '유효 항목(기반이 있으면 상속 포함)' }) items: ItemDto[]
  @ApiProperty({ type: [ReferenceDto] }) grounds: ReferenceDto[]
  @ApiProperty({ type: ReferenceDto, nullable: true }) base: ReferenceDto | null
  @ApiProperty({ type: [ReadinessProblemDto], description: '작성 중·반려일 때 검토 요청 사전 검사' })
  problems: ReadinessProblemDto[]
  @ApiProperty() needsReview: boolean
  @ApiProperty({ type: [String] }) needsReviewCauses: string[]
  @ApiProperty({ type: Number, nullable: true }) latestApprovedVersionNo: number | null
  @ApiProperty({ type: UserRefDto }) author: UserRefDto
  @ApiProperty({ type: [UserRefDto] }) editors: UserRefDto[]
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) approvedAt: string | null
  @ApiProperty({ format: 'date-time' }) createdAt: string
  @ApiProperty({ type: ReviewRequestDto, nullable: true }) reviewRequest: ReviewRequestDto | null
  @ApiProperty() unresolvedComments: number
  @ApiProperty() etag: string
  @ApiProperty({ type: BaselinePermissionsDto }) permissions: BaselinePermissionsDto
}
