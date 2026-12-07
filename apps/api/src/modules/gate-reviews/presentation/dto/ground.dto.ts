import { LINK_NAME_MAX, LINK_URL_MAX } from '@tig/rules'
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsInt, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator'

export class ReviewLinkDto {
  @ApiProperty({ maxLength: LINK_NAME_MAX })
  @IsString()
  @MaxLength(LINK_NAME_MAX)
  name: string

  @ApiProperty({ maxLength: LINK_URL_MAX, pattern: '^https?://' })
  @IsString()
  @MaxLength(LINK_URL_MAX)
  @Matches(/^https?:\/\//)
  url: string
}

export class GroundRefDto {
  @ApiProperty({ description: 'PRN-·BSL-·ADR- 코드' })
  @IsString()
  @Matches(/^(PRN|BSL|ADR)(-(AA|TA|DA))?-\d{4,}$/)
  code: string

  @ApiProperty() @IsInt() @Min(1) versionNo: number

  @ApiPropertyOptional({ description: '기준선 항목 번호' })
  @IsOptional()
  @IsInt()
  @Min(1)
  itemNo?: number
}

export class CitationDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiPropertyOptional() itemNo?: number
  @ApiProperty({ description: '예: BSL-TA-0003@v2 #7' }) label: string
  @ApiProperty({ type: String, nullable: true }) title: string | null
  @ApiProperty({ type: Number, nullable: true }) latestVersionNo: number | null
  @ApiProperty({ description: '대체·폐기되어 더는 현재 버전이 아님' }) retired: boolean
}
