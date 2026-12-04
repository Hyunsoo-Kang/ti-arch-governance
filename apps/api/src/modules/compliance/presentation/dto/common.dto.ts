import { REASON_MAX, REASON_MIN } from '@tig/rules'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsIn, IsInt, IsOptional, IsString, Matches, MaxLength, Min, MinLength } from 'class-validator'
import { GRADES } from '../../domain/score.js'

export class CmpLinkDto {
  @ApiProperty({ maxLength: 80 }) @IsString() @MaxLength(80) name: string
  @ApiProperty({ maxLength: 500, pattern: '^https?://' })
  @IsString()
  @MaxLength(500)
  @Matches(/^https?:\/\//)
  url: string
}

export class CmpGroundRefDto {
  @ApiProperty({ description: 'PRN-·BSL- 코드' })
  @IsString()
  @Matches(/^(PRN|BSL)(-(AA|TA|DA))?-\d{4,}$/)
  code: string

  @ApiProperty() @IsInt() @Min(1) versionNo: number

  @ApiPropertyOptional({ description: '기준선 항목 번호' })
  @IsOptional()
  @IsInt()
  @Min(1)
  itemNo?: number
}

export class CmpGroundDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiPropertyOptional() itemNo?: number
  @ApiProperty({ description: '예: BSL-TA-0003@v2 #7' }) label: string
  @ApiProperty({ type: String, nullable: true }) title: string | null
  @ApiProperty({ type: Number, nullable: true }) latestVersionNo: number | null
  @ApiProperty() retired: boolean
}

export class CitationRefDto {
  @ApiProperty({ pattern: '^(REV|ADR)-\\d{4,}$' })
  @IsString()
  @Matches(/^(REV|ADR)(-(AA|TA|DA))?-\d{4,}$/)
  code: string

  @ApiProperty() @IsInt() @Min(1) versionNo: number

  @ApiProperty({ enum: ['version', 'checklist', 'finding'] })
  @IsIn(['version', 'checklist', 'finding'])
  target: 'version' | 'checklist' | 'finding'

  @ApiPropertyOptional({ description: 'checklist C-n · finding F-n' })
  @IsOptional()
  @IsInt()
  @Min(1)
  no?: number
}

export class CitationViewDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty({ enum: ['version', 'checklist', 'finding'] }) target: string
  @ApiPropertyOptional() no?: number
  @ApiProperty({ description: 'REV-0012@v1 F-2' }) label: string
  @ApiProperty({ type: String, nullable: true }) title: string | null
  @ApiProperty() retired: boolean
  @ApiProperty({ type: String, nullable: true, description: '지적사항 현재 상태' }) currentStatus:
    string | null
  @ApiProperty({ type: String, nullable: true, description: '체크리스트 응답' }) answer: string | null
  @ApiProperty({ type: String, nullable: true }) severity: string | null
}

export class ReasonInputDto {
  @ApiProperty({ minLength: REASON_MIN, maxLength: REASON_MAX })
  @IsString()
  @MinLength(REASON_MIN)
  @MaxLength(REASON_MAX)
  reason: string
}

export class CmpReadinessItemDto {
  @ApiProperty() code: string
  @ApiProperty() message: string
  @ApiPropertyOptional({ type: [String] }) itemKeys?: string[]
}

export class CountsDto {
  @ApiProperty() compliant: number
  @ApiProperty() noncompliant: number
  @ApiProperty() exception: number
  @ApiProperty() na: number
  @ApiProperty() total: number
}

export class ScoreDto {
  @ApiProperty({ type: Number, nullable: true, description: '천분율(875 = 87.5%)' }) rate: number | null
  @ApiProperty({ type: String, enum: GRADES, nullable: true }) grade: string | null
  @ApiProperty({ type: CountsDto }) counts: CountsDto
  @ApiProperty() passThreshold: number
}
