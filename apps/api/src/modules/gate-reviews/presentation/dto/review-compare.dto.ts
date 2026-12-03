import { ApiProperty } from '@nestjs/swagger'
import { Type } from 'class-transformer'
import { IsInt, Min } from 'class-validator'
import { UserRefDto } from '../../../artifacts/index.js'
import { AnswerDto } from './review.dto.js'

export class CompareQueryDto {
  @ApiProperty() @Type(() => Number) @IsInt() @Min(1) from: number
  @ApiProperty() @Type(() => Number) @IsInt() @Min(1) to: number
}

export class AnswerChangeDto {
  @ApiProperty() itemNo: number
  @ApiProperty({ type: AnswerDto, nullable: true }) before: AnswerDto | null
  @ApiProperty({ type: AnswerDto, nullable: true }) after: AnswerDto | null
}

export class TextChangeDto {
  @ApiProperty() before: string
  @ApiProperty() after: string
}

export class ListChangeDto {
  @ApiProperty({ type: [String] }) added: string[]
  @ApiProperty({ type: [String] }) removed: string[]
}

export class ReviewCompareDto {
  @ApiProperty() from: number
  @ApiProperty() to: number
  @ApiProperty({ type: TextChangeDto }) title: TextChangeDto
  @ApiProperty({ type: TextChangeDto }) summary: TextChangeDto
  @ApiProperty({ type: [AnswerChangeDto] }) answers: AnswerChangeDto[]
  @ApiProperty({ type: ListChangeDto }) grounds: ListChangeDto
  @ApiProperty({ type: ListChangeDto }) technologies: ListChangeDto
}

export class ReviewExportDto {
  @ApiProperty() @IsInt() @Min(1) versionNo: number
}

export class ReviewExportResultDto {
  @ApiProperty({ format: 'uuid' }) exportId: string
  @ApiProperty({ format: 'date-time' }) exportedAt: string
  @ApiProperty({ type: UserRefDto }) exporter: UserRefDto
}
