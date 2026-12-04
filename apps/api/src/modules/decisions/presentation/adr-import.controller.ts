import { Controller, HttpCode, Inject, Param, ParseUUIDPipe, Post } from '@nestjs/common'
import {
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiParam,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger'
import { IsIn, IsInt, IsString, IsUUID, Matches, Max, MaxLength, Min } from 'class-validator'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { ValidBody } from '../../../shared/http/valid-body.js'
import { AdrImportUploads, XLSX_MEDIA_TYPE } from '../application/adr-import-uploads.js'
import { AdrImportCommit } from '../application/adr-import-commit.js'
import { ADR_IMPORT_FILE_LIMIT } from '../infrastructure/adr-workbook.js'
import { AdrConsequencesDto } from './dto/adr-version.dto.js'

class ImportUploadDto {
  @ApiProperty({ maxLength: 255 }) @IsString() @MaxLength(255) @Matches(/\.xlsx$/i) fileName: string
  @ApiProperty({ enum: [XLSX_MEDIA_TYPE] }) @IsIn([XLSX_MEDIA_TYPE]) mediaType: string
  @ApiProperty({ minimum: 1, maximum: ADR_IMPORT_FILE_LIMIT })
  @IsInt()
  @Min(1)
  @Max(ADR_IMPORT_FILE_LIMIT)
  sizeBytes: number
}

class ImportUploadIssuedDto {
  @ApiProperty({ format: 'uuid' }) uploadId: string
  @ApiProperty() uploadUrl: string
  @ApiProperty({ format: 'date-time' }) expiresAt: string
  @ApiProperty({ format: 'date-time' }) signedExpiresAt: string
}

class ImportPreviewInputDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() uploadId: string
}

class ImportIssueDto {
  @ApiPropertyOptional() sheet?: string
  @ApiPropertyOptional() address?: string
  @ApiProperty() message: string
}

class ImportOptionDto {
  @ApiProperty() name: string
  @ApiProperty() description: string
  @ApiProperty({ type: [String] }) pros: string[]
  @ApiProperty({ type: [String] }) cons: string[]
}

class ImportPreviewRowDto {
  @ApiProperty() adrKey: string
  @ApiProperty({ type: 'integer' }) row: number
  @ApiProperty() title: string
  @ApiProperty({ enum: ['AA', 'TA', 'DA'] }) area: 'AA' | 'TA' | 'DA'
  @ApiProperty() scopeLabel: string
  @ApiProperty({ type: [String] }) systems: string[]
  @ApiProperty({ type: [String] }) technologies: string[]
  @ApiProperty() context: string
  @ApiProperty({ type: [String] }) drivers: string[]
  @ApiProperty({ type: [ImportOptionDto] }) options: ImportOptionDto[]
  @ApiProperty({ type: String, nullable: true }) selectedOptionName: string | null
  @ApiProperty() rationale: string
  @ApiProperty({ type: AdrConsequencesDto }) consequences: AdrConsequencesDto
  @ApiPropertyOptional() proposal?: boolean
}

class ImportPreviewDto {
  @ApiProperty({ type: [ImportPreviewRowDto] }) items: ImportPreviewRowDto[]
  @ApiProperty({ type: [ImportIssueDto] }) errors: ImportIssueDto[]
  @ApiProperty({ type: [ImportIssueDto] }) warnings: ImportIssueDto[]
  @ApiPropertyOptional({ format: 'uuid' }) importId?: string
  @ApiPropertyOptional({ format: 'date-time' }) expiresAt?: string
}

class ImportCommitRowDto {
  @ApiProperty() adrKey: string
  @ApiProperty({ type: 'integer' }) row: number
  @ApiProperty() code: string
  @ApiProperty({ type: 'integer' }) versionNo: number
  @ApiProperty() proposal: boolean
}

@ApiTags('adrs')
@Controller('adrs/bulk-imports')
export class AdrImportController {
  constructor(
    @Inject(AdrImportUploads) private readonly uploads: AdrImportUploads,
    @Inject(AdrImportCommit) private readonly committer: AdrImportCommit,
  ) {}

  @Post('uploads')
  @ApiBody({ type: ImportUploadDto })
  @ApiCreatedResponse({ type: ImportUploadIssuedDto })
  @ApiProblems(400, 401, 403, 503)
  reserve(
    @CurrentSubject() actor: Subject,
    @ValidBody(ImportUploadDto) body: ImportUploadDto,
  ): Promise<ImportUploadIssuedDto> {
    return this.uploads.reserve(actor, body.sizeBytes)
  }

  @Post('preview')
  @HttpCode(200)
  @ApiBody({ type: ImportPreviewInputDto })
  @ApiOkResponse({ type: ImportPreviewDto })
  @ApiProblems(400, 401, 403, 404, 409)
  preview(
    @CurrentSubject() actor: Subject,
    @ValidBody(ImportPreviewInputDto) body: ImportPreviewInputDto,
  ): Promise<ImportPreviewDto> {
    return this.uploads.preview(actor, body.uploadId)
  }

  @Post(':importId/commit')
  @HttpCode(200)
  @ApiParam({ name: 'importId', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: [ImportCommitRowDto] })
  @ApiProblems(400, 401, 403, 404, 409)
  commit(
    @CurrentSubject() actor: Subject,
    @Param('importId', ParseUUIDPipe) importId: string,
  ): Promise<ImportCommitRowDto[]> {
    return this.committer.commit(actor, importId)
  }
}
