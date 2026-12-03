import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator'
import { DIVISION_CODES } from '../../../../shared/authz/index.js'
import { PROVIDERS, type Provider } from '../../domain/provider.js'

export class AiStatusDto {
  @ApiProperty({ description: 'AI 기능을 지금 쓸 수 있는지(설정 켜짐 + 제공자 키)' }) enabled: boolean
}

export class AiDivisionPolicyDto {
  @ApiProperty({ enum: DIVISION_CODES, enumName: 'DivisionCode' }) code: string
  @ApiProperty() name: string
  @ApiProperty() externalTransfer: boolean
}

export class AiSettingsDto {
  @ApiProperty() enabled: boolean
  @ApiProperty({ enum: PROVIDERS }) primaryProvider: string
  @ApiProperty() primaryModel: string
  @ApiProperty({ enum: PROVIDERS, nullable: true, type: String }) fallbackProvider: string | null
  @ApiProperty({ type: String, nullable: true }) fallbackModel: string | null
  @ApiProperty() dailyLimit: number
  @ApiProperty({ description: '사용자별 하루 채팅 질문 수(008 FR-023)' }) chatDailyLimit: number
  @ApiProperty({ description: 'AI 배치 사용(009 FR-016)' }) layoutEnabled: boolean
  @ApiProperty({ description: '011 인용 뒷받침 판정' }) judgeClaims: boolean
  @ApiProperty({ description: '011 범위 신뢰도 판정' }) judgeScope: boolean
  @ApiProperty({ description: '011 ADR 점검 항목별 점수' }) judgeAdrCheck: boolean
  @ApiProperty({ description: '011 컴플라이언스 사전 판정' }) judgeCompliance: boolean
  @ApiProperty({ description: '판정 키(TYPESAFE_API_KEY)가 있어 판정을 쓸 수 있음' }) judgeAvailable: boolean
  @ApiProperty({ type: [String], description: '키가 있는 제공자' }) configuredProviders: string[]
  @ApiProperty({ type: [AiDivisionPolicyDto] }) divisions: AiDivisionPolicyDto[]
  @ApiProperty() etag: string
}

export class AiDivisionPolicyInputDto {
  @ApiProperty({ enum: DIVISION_CODES, enumName: 'DivisionCode' }) @IsIn(DIVISION_CODES) code: string
  @ApiProperty() @IsBoolean() externalTransfer: boolean
}

export class UpdateAiSettingsDto {
  @ApiPropertyOptional() @IsOptional() @IsBoolean() enabled?: boolean
  @ApiPropertyOptional({ enum: PROVIDERS })
  @IsOptional()
  @IsIn(PROVIDERS)
  primaryProvider?: Provider
  @ApiPropertyOptional({ maxLength: 80 }) @IsOptional() @IsString() @Length(1, 80) primaryModel?: string
  @ApiPropertyOptional({ enum: PROVIDERS, nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsIn(PROVIDERS)
  fallbackProvider?: Provider | null
  @ApiPropertyOptional({ maxLength: 80, nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @Length(1, 80)
  fallbackModel?: string | null
  @ApiPropertyOptional({ minimum: 1, maximum: 200 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  dailyLimit?: number
  @ApiPropertyOptional({ minimum: 1, maximum: 500 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  chatDailyLimit?: number
  @ApiPropertyOptional({ description: 'AI 배치 사용(009)' })
  @IsOptional()
  @IsBoolean()
  layoutEnabled?: boolean
  @ApiPropertyOptional({ description: '011 인용 뒷받침 판정' })
  @IsOptional()
  @IsBoolean()
  judgeClaims?: boolean
  @ApiPropertyOptional({ description: '011 범위 신뢰도 판정' })
  @IsOptional()
  @IsBoolean()
  judgeScope?: boolean
  @ApiPropertyOptional({ description: '011 ADR 점검 항목별 점수' })
  @IsOptional()
  @IsBoolean()
  judgeAdrCheck?: boolean
  @ApiPropertyOptional({ description: '011 컴플라이언스 사전 판정' })
  @IsOptional()
  @IsBoolean()
  judgeCompliance?: boolean
  @ApiPropertyOptional({ type: [AiDivisionPolicyInputDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => AiDivisionPolicyInputDto)
  divisions?: AiDivisionPolicyInputDto[]
}
