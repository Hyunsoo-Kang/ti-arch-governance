import {
  Controller,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import {
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiParam,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger'
import { CurrentSubject, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ApiProblems } from '../../../shared/http/api-problem.decorator.js'
import { AdrImportPreview } from '../application/adr-import-preview.js'
import { AdrImportCommit } from '../application/adr-import-commit.js'
import { ADR_IMPORT_FILE_LIMIT } from '../infrastructure/adr-workbook.js'
import { AdrConsequencesDto } from './dto/adr.dto.js'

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
    @Inject(AdrImportPreview) private readonly imports: AdrImportPreview,
    @Inject(AdrImportCommit) private readonly committer: AdrImportCommit,
  ) {}

  @Post('preview')
  @HttpCode(200)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOkResponse({ type: ImportPreviewDto })
  @ApiProblems(400, 401, 403)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: ADR_IMPORT_FILE_LIMIT + 1, files: 1, fields: 0 } }),
  )
  preview(
    @CurrentSubject() actor: Subject,
    @UploadedFile() file?: { originalname: string; buffer: Buffer },
  ): Promise<ImportPreviewDto> {
    if (!file?.originalname.toLowerCase().endsWith('.xlsx'))
      throw new DomainError('validation', 'XLSX 파일이 필요합니다', {
        errors: [{ field: 'file', message: '.xlsx 파일을 한 개 선택해 주세요' }],
      })
    return this.imports.preview(actor, file.buffer)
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
