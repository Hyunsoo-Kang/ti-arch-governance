import { ApiProperty } from '@nestjs/swagger'
import { IsInt, Matches, Min } from 'class-validator'
import { UserRefDto } from '../../../artifacts/index.js'

export class AdrExportDto {
  @ApiProperty({ pattern: '^ADR-[0-9]{4,}$' })
  @Matches(/^ADR-\d{4,}$/)
  code: string

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  versionNo: number
}

export class AdrExportResultDto {
  @ApiProperty() exportId: string
  @ApiProperty({ format: 'date-time' }) exportedAt: string
  @ApiProperty({ type: UserRefDto }) exporter: UserRefDto
}
