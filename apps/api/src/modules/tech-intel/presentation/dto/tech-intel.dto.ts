import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsOptional, IsString, Length, Matches, ValidateIf } from 'class-validator'

export class TechIntelCycleDto {
  @ApiProperty({ example: '3.2' }) name: string
  @ApiProperty({ type: String, nullable: true, format: 'date' }) eolFrom: string | null
  @ApiProperty({ enum: ['eol', 'soon', 'supported', 'unknown'], enumName: 'EolState' }) state: string
}

export class TechVulnerabilityDto {
  @ApiProperty() osvId: string
  @ApiProperty({ type: String, nullable: true }) cve: string | null
  @ApiProperty({ type: String, nullable: true, enum: ['CRITICAL', 'HIGH', 'MODERATE', 'LOW'] })
  severity: string | null
  @ApiProperty() summary: string
}

export class TechVulnerabilityCountsDto {
  @ApiProperty() CRITICAL: number
  @ApiProperty() HIGH: number
  @ApiProperty() MODERATE: number
  @ApiProperty() LOW: number
  @ApiProperty() UNKNOWN: number
}

export class TechVulnerabilitiesDto {
  @ApiProperty() total: number
  @ApiProperty({ type: TechVulnerabilityCountsDto }) bySeverity: TechVulnerabilityCountsDto
  @ApiProperty({ type: [TechVulnerabilityDto], description: '심각한 순 5건' }) top: TechVulnerabilityDto[]
}

export class TechIntelDto {
  @ApiProperty({ type: String, nullable: true, description: 'endoflife.date 제품 이름' }) eolProduct:
    string | null
  @ApiProperty({ type: String, nullable: true, description: 'OSV 조회 purl' }) osvPackage: string | null
  @ApiProperty({ description: '출처를 관리자가 정했음(자동 연결이 덮어쓰지 않음)' }) pinned: boolean
  @ApiProperty({ type: String, nullable: true }) latestVersion: string | null
  @ApiProperty({ type: String, nullable: true, format: 'date' }) latestReleasedOn: string | null
  @ApiProperty({ type: String, nullable: true, format: 'date-time' }) checkedAt: string | null
  @ApiProperty({ type: String, nullable: true, description: '마지막 확인 실패 이유' }) error: string | null
  @ApiProperty({ type: TechIntelCycleDto, nullable: true, description: '최소 버전이 속한 주기' })
  cycle: TechIntelCycleDto | null
  @ApiProperty({ type: TechVulnerabilitiesDto, description: '최소 버전의 알려진 취약점' })
  vulnerabilities: TechVulnerabilitiesDto
}

export class TechIntelRunDto {
  @ApiProperty({ description: '확인한 기술 수' }) technologies: number
  @ApiProperty({ description: '이번에 자동으로 출처를 이은 기술 수' }) linked: number
  @ApiProperty({ description: '확인에 실패한 기술 수' }) failed: number
  @ApiProperty({ description: '찾은 소식 수(이미 알린 것 포함)' }) findings: number
  @ApiProperty({ description: '웹훅으로 새로 알린 수' }) notified: number
}

export class TechIntelSourceDto {
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'spring-boot',
    description: 'null이면 연결 끊음',
  })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @Matches(/^[a-z0-9][a-z0-9.+_-]{0,79}$/)
  eolProduct?: string | null

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'pkg:maven/org.springframework/spring-webmvc',
    description: '버전 없는 purl. null이면 연결 끊음',
  })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString()
  @Length(8, 200)
  @Matches(/^pkg:[a-z]+\/[^@?#\s]+$/)
  osvPackage?: string | null
}

export class TechIntelSourceViewDto {
  @ApiProperty({ type: String, nullable: true }) eolProduct: string | null
  @ApiProperty({ type: String, nullable: true }) osvPackage: string | null
  @ApiProperty() pinned: boolean
}
