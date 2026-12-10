import {
  REASON_MAX,
  REASON_MIN,
  RESPONSE_LIMITS,
  TITLE_MAX,
  DOCUMENT_TEXT_MAX as FIELD_MAX,
} from '@tig/rules'
import { ApiProperty, type ApiPropertyOptions, ApiPropertyOptional } from '@nestjs/swagger'
import { Transform, Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator'
import { ARCHITECT_AREAS, DIVISION_CODES } from '../../../../shared/authz/index.js'
import { LinkDto, UserRefDto, VERSION_STATUSES } from '../../../artifacts/index.js'
import { ReviewRequestDto } from '../../../reviews/index.js'
import { ProjectRefDto, TagDto, TaxonomyTermDto } from '../../../taxonomy/index.js'
import { PROJECT_FILTER, PROJECT_KEY } from '../../../../shared/http/project-key.js'
import { V2_LIMITS } from '../../domain/principle-body.js'

export {
  AddReviewersDto,
  CandidateDto,
  DecideDto,
  RequestReviewDto,
  ReviewerDto,
  ReviewRequestDto,
} from '../../../reviews/index.js'
import { PageLimit, PageNumber } from '../../../../shared/http/pagination.js'
import { toArray } from '../../../../shared/http/query-transforms.js'

export const SCOPE_DIVISIONS = DIVISION_CODES.filter((c) => c !== 'COMMON')

export class PrincipleScopeDto {
  @ApiProperty({ enum: ['common', 'divisions', 'clients'] })
  @IsIn(['common', 'divisions', 'clients'])
  kind: 'common' | 'divisions' | 'clients'

  @ApiPropertyOptional({ enum: SCOPE_DIVISIONS, isArray: true, description: 'kind=divisions일 때 1개 이상' })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsIn(SCOPE_DIVISIONS, { each: true })
  codes?: string[]

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    description: 'kind=clients일 때 고객사 1개 이상(053)',
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('all', { each: true })
  ids?: string[]
}

/** 실행형 원칙(principle@2, 010) 예외 */
export class PrincipleExceptionsDto {
  @ApiProperty({ maxLength: V2_LIMITS.conditions, description: '예외가 허용되는 조건' })
  @IsString()
  @MaxLength(V2_LIMITS.conditions)
  conditions: string

  @ApiProperty({ maxLength: V2_LIMITS.process, description: '승인 절차(예: ADR로 승인)' })
  @IsString()
  @MaxLength(V2_LIMITS.process)
  process: string
}

/** 실행형 원칙 영향 */
export class PrincipleImpactsDto {
  @ApiProperty({ maxLength: V2_LIMITS.impact }) @IsString() @MaxLength(V2_LIMITS.impact) organization: string
  @ApiProperty({ maxLength: V2_LIMITS.impact }) @IsString() @MaxLength(V2_LIMITS.impact) technology: string
  @ApiProperty({ maxLength: V2_LIMITS.impact }) @IsString() @MaxLength(V2_LIMITS.impact) cost: string
}

/** 대응 전략 행: 전략·Task(061) */
export class ResponseItemDto {
  @ApiProperty({ maxLength: RESPONSE_LIMITS.title })
  @IsString()
  @MaxLength(RESPONSE_LIMITS.title)
  title: string

  @ApiProperty({ maxLength: RESPONSE_LIMITS.detail })
  @IsString()
  @MaxLength(RESPONSE_LIMITS.detail)
  detail: string
}

/** 대응 전략 행: 위험과 대응(061) */
export class ResponseRiskDto {
  @ApiProperty({ maxLength: RESPONSE_LIMITS.title })
  @IsString()
  @MaxLength(RESPONSE_LIMITS.title)
  risk: string

  @ApiProperty({ maxLength: RESPONSE_LIMITS.detail })
  @IsString()
  @MaxLength(RESPONSE_LIMITS.detail)
  mitigation: string
}

/** 요구사항 원칙의 대응 전략(061). 요구사항 원칙(고객사 범위, 이름이 `[번호]`로 시작)만 저장된다 */
export class RequirementResponseDto {
  @ApiProperty({ maxLength: RESPONSE_LIMITS.goal, description: '목표 한 줄' })
  @IsString()
  @MaxLength(RESPONSE_LIMITS.goal)
  goal: string

  @ApiProperty({ type: [ResponseItemDto], maxItems: RESPONSE_LIMITS.rows })
  @IsArray()
  @ArrayMaxSize(RESPONSE_LIMITS.rows)
  @ValidateNested({ each: true })
  @Type(() => ResponseItemDto)
  strategies: ResponseItemDto[]

  @ApiProperty({ type: [ResponseItemDto], maxItems: RESPONSE_LIMITS.rows })
  @IsArray()
  @ArrayMaxSize(RESPONSE_LIMITS.rows)
  @ValidateNested({ each: true })
  @Type(() => ResponseItemDto)
  tasks: ResponseItemDto[]

  @ApiProperty({ type: [ResponseRiskDto], maxItems: RESPONSE_LIMITS.rows })
  @IsArray()
  @ArrayMaxSize(RESPONSE_LIMITS.rows)
  @ValidateNested({ each: true })
  @Type(() => ResponseRiskDto)
  risks: ResponseRiskDto[]
}

const ITEMS: ApiPropertyOptions = {
  type: [String],
  maxItems: V2_LIMITS.items,
  description: `항목마다 ${V2_LIMITS.item}자 이하`,
}

/** 실행형 원칙 본문(010 data-model PrincipleBodyV2, 적용 범위 제외) */
export class PrincipleActionableDto {
  @ApiProperty({ maxLength: V2_LIMITS.statement, description: '원칙 한두 문장' }) statement: string
  @ApiProperty({ maxLength: V2_LIMITS.problem, description: '해결하는 문제' }) problem: string
  @ApiProperty(ITEMS) benefits: string[]
  @ApiProperty(ITEMS) dos: string[]
  @ApiProperty(ITEMS) donts: string[]
  @ApiProperty(ITEMS) checks: string[]
  @ApiProperty({ type: PrincipleExceptionsDto }) exceptions: PrincipleExceptionsDto
  @ApiProperty({ type: PrincipleImpactsDto }) impacts: PrincipleImpactsDto
  @ApiProperty({ type: RequirementResponseDto, description: '대응 전략(061). 요구사항 원칙이 아니면 빈 것' })
  response: RequirementResponseDto
}

class PrincipleFieldsDto {
  // principle@2(010): 새 원칙·새 버전 초안은 이 칸들을 쓴다
  @ApiPropertyOptional({ maxLength: V2_LIMITS.problem })
  @IsOptional()
  @IsString()
  @MaxLength(V2_LIMITS.problem)
  problem?: string

  @ApiPropertyOptional(ITEMS)
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(V2_LIMITS.items)
  @IsString({ each: true })
  @MaxLength(V2_LIMITS.item, { each: true })
  benefits?: string[]

  @ApiPropertyOptional(ITEMS)
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(V2_LIMITS.items)
  @IsString({ each: true })
  @MaxLength(V2_LIMITS.item, { each: true })
  dos?: string[]

  @ApiPropertyOptional(ITEMS)
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(V2_LIMITS.items)
  @IsString({ each: true })
  @MaxLength(V2_LIMITS.item, { each: true })
  donts?: string[]

  @ApiPropertyOptional(ITEMS)
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(V2_LIMITS.items)
  @IsString({ each: true })
  @MaxLength(V2_LIMITS.item, { each: true })
  checks?: string[]

  @ApiPropertyOptional({ type: PrincipleExceptionsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PrincipleExceptionsDto)
  exceptions?: PrincipleExceptionsDto

  @ApiPropertyOptional({ type: PrincipleImpactsDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PrincipleImpactsDto)
  impacts?: PrincipleImpactsDto

  @ApiPropertyOptional({
    type: RequirementResponseDto,
    description: '대응 전략(061). 요구사항 원칙이 아니면 저장하지 않는다',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => RequirementResponseDto)
  response?: RequirementResponseDto

  @ApiPropertyOptional({ maxLength: FIELD_MAX, description: '마크다운' })
  @IsOptional()
  @IsString()
  @MaxLength(FIELD_MAX)
  statement?: string

  @ApiPropertyOptional({ maxLength: FIELD_MAX })
  @IsOptional()
  @IsString()
  @MaxLength(FIELD_MAX)
  rationale?: string

  @ApiPropertyOptional({ maxLength: FIELD_MAX })
  @IsOptional()
  @IsString()
  @MaxLength(FIELD_MAX)
  implications?: string

  @ApiPropertyOptional({ type: [String], maxItems: 20, example: ['PRN-AA-0001@v1'] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  relatedCitations?: string[]
}

export class CreatePrincipleDto extends PrincipleFieldsDto {
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' })
  @IsIn(ARCHITECT_AREAS)
  area: (typeof ARCHITECT_AREAS)[number]

  @ApiProperty({ maxLength: TITLE_MAX })
  @IsString()
  @MaxLength(TITLE_MAX)
  name: string

  @ApiProperty({ type: PrincipleScopeDto })
  @ValidateNested()
  @Type(() => PrincipleScopeDto)
  scope: PrincipleScopeDto

  @ApiPropertyOptional({ description: '067 프로젝트 `{부문}/{코드}`. 범위에 든 고객사의 프로젝트만' })
  @IsOptional()
  @Matches(PROJECT_KEY)
  projectCode?: string

  @ApiPropertyOptional({ type: [String], format: 'uuid', maxItems: 30 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsUUID('all', { each: true })
  termIds?: string[]

  @ApiPropertyOptional({ type: [String], maxItems: 30 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(50, { each: true })
  tags?: string[]
}

export class EditPrincipleDraftDto extends PrincipleFieldsDto {
  @ApiPropertyOptional({ maxLength: TITLE_MAX })
  @IsOptional()
  @IsString()
  @MaxLength(TITLE_MAX)
  name?: string

  @ApiPropertyOptional({ type: PrincipleScopeDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PrincipleScopeDto)
  scope?: PrincipleScopeDto
}

export class PrinciplePermissionsDto {
  @ApiProperty() edit: boolean
  @ApiProperty() requestReview: boolean
  @ApiProperty({ description: '검토자 추가·빼기·철회' }) manageReview: boolean
  @ApiProperty() decide: boolean
  @ApiProperty() revise: boolean
  @ApiProperty() deprecate: boolean
  @ApiProperty() comment: boolean
  @ApiProperty({ description: '태그·기술 카테고리 변경' }) metadata: boolean
  @ApiProperty() export: boolean
}

export class PrincipleScopeViewDto {
  @ApiProperty({ enum: ['common', 'divisions'] }) kind: string
  @ApiPropertyOptional({ type: [String] }) codes?: string[]
}

export class PrincipleVersionDto {
  @ApiProperty({ example: 'PRN-TA-0003' }) code: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' }) area: string
  @ApiProperty() versionNo: number
  @ApiProperty({ example: 'PRN-TA-0003@v2' }) citation: string
  @ApiProperty() name: string
  @ApiProperty({ enum: ['principle@1', 'principle@2'], description: '본문 판(010). @1은 이전 형식' })
  bodySchema: 'principle@1' | 'principle@2'
  @ApiProperty({ description: '@1 서술 또는 @2 원칙 문장' }) statement: string
  @ApiProperty({ description: '@1만(@2는 빈 글)' }) rationale: string
  @ApiProperty({ description: '@1만(@2는 빈 글)' }) implications: string
  @ApiProperty({ type: PrincipleActionableDto, nullable: true, description: '@2 실행형 본문' })
  actionable: PrincipleActionableDto | null
  @ApiProperty({ type: PrincipleScopeViewDto }) scope: PrincipleScopeViewDto
  @ApiProperty({ enum: VERSION_STATUSES, enumName: 'VersionStatus' }) status: string
  @ApiProperty() needsReview: boolean
  @ApiProperty({ type: Number, nullable: true }) latestApprovedVersionNo: number | null
  @ApiProperty({ type: UserRefDto }) author: UserRefDto
  @ApiProperty({ type: [UserRefDto] }) editors: UserRefDto[]
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) approvedAt: string | null
  @ApiProperty({ format: 'date-time' }) createdAt: string
  @ApiProperty({ type: [LinkDto] }) related: LinkDto[]
  @ApiProperty({ type: ReviewRequestDto, nullable: true }) reviewRequest: ReviewRequestDto | null
  @ApiProperty() unresolvedComments: number
  @ApiProperty() etag: string
  @ApiProperty({ type: PrinciplePermissionsDto }) permissions: PrinciplePermissionsDto
}

export class CreatedPrincipleDto {
  @ApiProperty({ example: 'PRN-TA-0003' }) code: string
}

export class ListPrinciplesQueryDto {
  @ApiPropertyOptional({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' })
  @IsOptional()
  @IsIn(ARCHITECT_AREAS)
  area?: (typeof ARCHITECT_AREAS)[number]

  @ApiPropertyOptional({ enum: VERSION_STATUSES, enumName: 'VersionStatus' })
  @IsOptional()
  @IsIn(VERSION_STATUSES)
  status?: (typeof VERSION_STATUSES)[number]

  @ApiPropertyOptional({ enum: SCOPE_DIVISIONS, description: '이 부문이 범위에 든 원칙과 전사 공통' })
  @IsOptional()
  @IsIn(SCOPE_DIVISIONS)
  division?: (typeof SCOPE_DIVISIONS)[number]

  @ApiPropertyOptional({ format: 'uuid', description: '이 고객사 범위 문서만(053)' })
  @IsOptional()
  @IsUUID()
  clientId?: string

  @ApiPropertyOptional({ description: '067 프로젝트 `{부문}/{코드}` 또는 none' })
  @IsOptional()
  @Matches(PROJECT_FILTER)
  project?: string

  @ApiPropertyOptional({ type: [String], format: 'uuid' })
  @IsOptional()
  @Transform(toArray)
  @IsArray()
  @IsUUID('all', { each: true })
  termId?: string[]

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @Transform(toArray)
  @IsArray()
  @IsString({ each: true })
  tag?: string[]

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  includeDeprecated?: boolean

  @PageNumber()
  page?: number

  @PageLimit()
  limit?: number
}

export class PrincipleSummaryDto {
  @ApiProperty() code: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' }) area: string
  @ApiProperty() name: string
  @ApiProperty({ enum: VERSION_STATUSES, enumName: 'VersionStatus' }) status: string
  @ApiProperty() versionNo: number
  @ApiProperty() hasOpenDraft: boolean
  @ApiProperty({ type: PrincipleScopeViewDto }) scope: PrincipleScopeViewDto
  @ApiProperty() needsReview: boolean
  @ApiProperty({ type: [TaxonomyTermDto] }) terms: TaxonomyTermDto[]
  @ApiProperty({ type: [TagDto] }) tags: TagDto[]
  @ApiProperty({ type: ProjectRefDto, nullable: true, description: '067 프로젝트' })
  project: ProjectRefDto | null
  @ApiProperty({ format: 'date-time' }) updatedAt: string
}

export class PrinciplePageDto {
  @ApiProperty({ type: [PrincipleSummaryDto] }) items: PrincipleSummaryDto[]
  @ApiProperty() total: number
  @ApiProperty() page: number
  @ApiProperty() limit: number
}

export class PrincipleHistoryDto {
  @ApiProperty() versionNo: number
  @ApiProperty({ enum: VERSION_STATUSES, enumName: 'VersionStatus' }) status: string
  @ApiProperty({ type: UserRefDto }) author: UserRefDto
  @ApiProperty({ type: [UserRefDto] }) approvedBy: UserRefDto[]
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) approvedAt: string | null
  @ApiProperty({ type: [String] }) rejectionReasons: string[]
  @ApiProperty({ format: 'date-time' }) createdAt: string
}

export class PrincipleDetailDto {
  @ApiProperty() code: string
  @ApiProperty({ enum: ARCHITECT_AREAS, enumName: 'ArchitectArea' }) area: string
  @ApiProperty({ type: UserRefDto }) owner: UserRefDto
  @ApiProperty({ enum: ['active', 'deprecated'] }) lifecycle: string
  @ApiProperty({ type: String, nullable: true }) replacedBy: string | null
  @ApiProperty({ type: PrincipleVersionDto }) current: PrincipleVersionDto
  @ApiProperty({ type: Number, nullable: true }) openDraftVersionNo: number | null
  @ApiProperty({ type: [PrincipleHistoryDto] }) versions: PrincipleHistoryDto[]
  @ApiProperty({ type: [LinkDto] }) referencedBy: LinkDto[]
  @ApiProperty({ type: [TaxonomyTermDto] }) terms: TaxonomyTermDto[]
  @ApiProperty({ type: [TagDto] }) tags: TagDto[]
  @ApiProperty({ type: Number, nullable: true }) catalogRank: number | null
  @ApiProperty({ type: ProjectRefDto, nullable: true, description: '067 프로젝트' })
  project: ProjectRefDto | null
  @ApiProperty({ description: '메타데이터 락(PATCH /artifacts/{code}/metadata)' }) etag: string
}

export class DeprecationRequestDto {
  @ApiProperty({ minLength: REASON_MIN, maxLength: REASON_MAX })
  @IsString()
  @MaxLength(REASON_MAX)
  reason: string

  @ApiPropertyOptional({ example: 'PRN-TA-0004', description: '대체 원칙(승인된 PRN)' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  replacementCode?: string

  @ApiPropertyOptional({ type: [String], format: 'uuid', maxItems: 10, description: '승인본이 있으면 필수' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID('all', { each: true })
  reviewerIds?: string[]
}

/** 053 "이 내용으로 새 초안": 범위만 새로 고른다 */
export class CopyPrincipleDto {
  @ApiProperty({ type: PrincipleScopeDto })
  @ValidateNested()
  @Type(() => PrincipleScopeDto)
  scope: PrincipleScopeDto
}
