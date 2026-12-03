import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import { IsOptional, IsString, MaxLength } from 'class-validator'
import { ScopeViewDto } from './baseline-version.dto.js'

export class CandidatesQueryDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string
}

export class ReferenceCandidateDto {
  @ApiProperty() code: string
  @ApiProperty() versionNo: number
  @ApiProperty() name: string
  @ApiProperty() citation: string
  @ApiProperty({ type: ScopeViewDto }) scope: ScopeViewDto
}
