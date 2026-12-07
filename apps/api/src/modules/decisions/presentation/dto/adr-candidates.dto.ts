import { ApiProperty } from '@nestjs/swagger'
import { LEVELS } from '../../../baselines/index.js'
import { AdrRefDto } from './adr-version.dto.js'

export class CitableItemDto {
  @ApiProperty({ example: 'BSL-TA-0003@v2 #7' }) citation: string
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() itemNo: number
  @ApiProperty({ type: AdrRefDto }) technology: AdrRefDto
  @ApiProperty({ enum: LEVELS, enumName: 'BaselineLevel' }) level: string
  @ApiProperty() versionLabel: string
}

export class GroundCandidateDto {
  @ApiProperty() citation: string
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() name: string
  @ApiProperty({ enum: ['principle', 'baseline'] }) kind: string
  @ApiProperty({ type: [CitableItemDto] }) items: CitableItemDto[]
}

export class SupersedeCandidateDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() title: string
  @ApiProperty() citation: string
}
