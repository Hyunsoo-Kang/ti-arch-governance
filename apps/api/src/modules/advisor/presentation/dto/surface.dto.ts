import { ApiExtraModels, ApiProperty, ApiPropertyOptional, getSchemaPath } from '@nestjs/swagger'
import { ACTIONS, CATALOG_ID, COMPONENT_NAMES } from '../../domain/surface/catalog.js'

/** 009 권고 결과 A2UI v1.0 화면(contracts/governance-catalog.md). 엄격한 규칙은 서버 검사기가 지킨다 */

export class PathBindingDto {
  @ApiProperty({ name: '@path', example: '/summary' }) '@path': string
}

export class SurfaceTabDto {
  @ApiProperty() title: string
  @ApiProperty() child: string
}

export class SurfaceActionEventDto {
  @ApiProperty({ enum: ACTIONS }) name: (typeof ACTIONS)[number]
  @ApiPropertyOptional({
    type: 'object',
    properties: { claims: { type: 'array', items: { type: 'string' } } },
  })
  context?: { claims?: string[] }
}

export class SurfaceActionDto {
  @ApiProperty({ type: SurfaceActionEventDto }) event: SurfaceActionEventDto
}

export class GovernanceComponentDto {
  @ApiProperty({ example: 'root' }) id: string
  @ApiProperty({ enum: COMPONENT_NAMES, enumName: 'GovernanceComponentName' })
  component: (typeof COMPONENT_NAMES)[number]
  @ApiPropertyOptional({ type: [String] }) children?: string[]
  @ApiPropertyOptional() child?: string
  @ApiPropertyOptional({ type: [SurfaceTabDto] }) tabs?: SurfaceTabDto[]
  @ApiPropertyOptional({ maxLength: 40 }) title?: string
  @ApiPropertyOptional({ enum: ['primary', 'default', 'subtle'] }) emphasis?: 'primary' | 'default' | 'subtle'
  @ApiPropertyOptional({ enum: ['neutral', 'info', 'warning', 'danger'] }) tone?:
    'neutral' | 'info' | 'warning' | 'danger'
  @ApiPropertyOptional({ enum: ['sm', 'md', 'lg'] }) gap?: 'sm' | 'md' | 'lg'
  @ApiPropertyOptional() wrap?: boolean
  @ApiPropertyOptional({
    description: 'Summary·ScopeNote는 경로, Highlight는 40자 이하 Label',
    oneOf: [{ type: 'string' }, { $ref: getSchemaPath(PathBindingDto) }],
  })
  text?: string | PathBindingDto
  @ApiPropertyOptional({ type: PathBindingDto }) stats?: PathBindingDto
  @ApiPropertyOptional({ type: [String], description: '주장 key 목록' }) claims?: string[]
  @ApiPropertyOptional({ description: 'Highlight가 가리키는 주장 key' }) claim?: string
  @ApiPropertyOptional({ enum: ['list', 'cards', 'compact', 'primary', 'default'] }) variant?: string
  @ApiPropertyOptional() showQuestions?: boolean
  @ApiPropertyOptional({ maxLength: 40 }) label?: string
  @ApiPropertyOptional({ type: SurfaceActionDto }) action?: SurfaceActionDto
}

export class SurfaceStatsDto {
  @ApiProperty() total: number
  @ApiProperty() verified: number
  @ApiProperty() removed: number
  @ApiProperty({ type: Number, nullable: true }) rate: number | null
}

/** 007 ClaimDto + 구역. 순환 import를 피하려고 스키마 참조로만 잇는다 */
export interface SurfaceClaim {
  key: string
  section: string
  [field: string]: unknown
}

export class AdviceSurfaceDataDto {
  @ApiProperty() summary: string
  @ApiProperty({ type: String, nullable: true }) scopeNote: string | null
  @ApiProperty({ type: SurfaceStatsDto }) stats: SurfaceStatsDto
  @ApiProperty({
    type: 'object',
    description: '주장 key → 007 ClaimDto + section',
    additionalProperties: {
      allOf: [
        { $ref: '#/components/schemas/ClaimDto' },
        {
          type: 'object',
          required: ['section'],
          properties: {
            section: {
              type: 'string',
              enum: ['principles', 'technologies', 'decisions', 'similar', 'risks'],
            },
          },
        },
      ],
    },
  })
  claims: Record<string, SurfaceClaim>
  @ApiProperty({
    type: 'object',
    properties: Object.fromEntries(
      ['principles', 'technologies', 'decisions', 'similar', 'risks'].map((s) => [
        s,
        { type: 'array', items: { type: 'string' } },
      ]),
    ),
    required: ['principles', 'technologies', 'decisions', 'similar', 'risks'],
  })
  sections: Record<'principles' | 'technologies' | 'decisions' | 'similar' | 'risks', string[]>
}

export class CreateSurfaceBodyDto {
  @ApiProperty() surfaceId: string
  @ApiProperty({ example: CATALOG_ID }) catalogId: string
}
export class UpdateComponentsBodyDto {
  @ApiProperty() surfaceId: string
  @ApiProperty({ type: [GovernanceComponentDto] }) components: GovernanceComponentDto[]
}
export class UpdateDataModelBodyDto {
  @ApiProperty() surfaceId: string
  @ApiProperty({ enum: ['/'] }) path: '/'
  @ApiProperty({ type: AdviceSurfaceDataDto }) value: AdviceSurfaceDataDto
}

export class CreateSurfaceMessageDto {
  @ApiProperty({ enum: ['1.0'] }) version: '1.0'
  @ApiProperty({ type: CreateSurfaceBodyDto }) createSurface: CreateSurfaceBodyDto
}
export class UpdateComponentsMessageDto {
  @ApiProperty({ enum: ['1.0'] }) version: '1.0'
  @ApiProperty({ type: UpdateComponentsBodyDto }) updateComponents: UpdateComponentsBodyDto
}
export class UpdateDataModelMessageDto {
  @ApiProperty({ enum: ['1.0'] }) version: '1.0'
  @ApiProperty({ type: UpdateDataModelBodyDto }) updateDataModel: UpdateDataModelBodyDto
}

/** createSurface → updateComponents → updateDataModel 세 메시지를 이름 붙은 칸으로 싣는다(생성 타입을 쓰기 쉽게) */
@ApiExtraModels(PathBindingDto)
export class AdviceSurfaceDto {
  @ApiProperty({ example: CATALOG_ID }) catalogId: string
  @ApiProperty({ example: '1.0.0' }) catalogVersion: string
  @ApiProperty() fallback: boolean
  @ApiProperty({
    enum: ['disabled', 'empty', 'invalid', 'timeout', 'provider_error', 'legacy'],
    nullable: true,
    type: String,
  })
  fallbackReason: 'disabled' | 'empty' | 'invalid' | 'timeout' | 'provider_error' | 'legacy' | null
  @ApiProperty({ type: CreateSurfaceMessageDto }) create: CreateSurfaceMessageDto
  @ApiProperty({ type: UpdateComponentsMessageDto }) components: UpdateComponentsMessageDto
  @ApiProperty({ type: UpdateDataModelMessageDto }) data: UpdateDataModelMessageDto
}

export class AiLayoutMetricsDto {
  @ApiProperty() surfaces: number
  @ApiProperty({ type: Number, nullable: true, description: 'AI 배치로 보인 비율' }) aiLayoutRate:
    number | null
  @ApiProperty({ type: 'object', additionalProperties: { type: 'integer' } }) fallbackByReason: Record<
    string,
    number
  >
  @ApiProperty({ type: 'object', additionalProperties: { type: 'integer' } }) droppedByReason: Record<
    string,
    number
  >
}
