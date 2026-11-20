import { ApiProperty } from '@nestjs/swagger'
import { IsString, Length } from 'class-validator'
import { VERSION_STATUSES } from '../../../artifacts/index.js'

export class SearchQueryDto {
  @ApiProperty({ minLength: 1, maxLength: 100 })
  @IsString()
  @Length(1, 100)
  q: string
}

export class SearchHitDto {
  @ApiProperty({ example: 'PRN-AA-0007' }) code: string
  @ApiProperty() title: string
  @ApiProperty({ enum: ['PRN', 'BSL', 'ADR', 'REV', 'CMP'], enumName: 'ArtifactType' }) type: string
  @ApiProperty({ enum: VERSION_STATUSES, enumName: 'VersionStatus' }) status: string
  @ApiProperty() needsReview: boolean
  @ApiProperty({ example: '/artifacts/PRN-AA-0007' }) href: string
}
