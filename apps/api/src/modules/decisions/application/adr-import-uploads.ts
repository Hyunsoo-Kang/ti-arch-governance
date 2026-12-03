import { randomUUID } from 'node:crypto'
import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { ObjectStorage } from '../../../shared/storage/object-storage.js'
import { ADR_IMPORT_FILE_LIMIT } from '../infrastructure/adr-workbook.js'
import { AdrImportPreview, requireAdrImportAuthor } from './adr-import-preview.js'

export const ADR_IMPORT_STORAGE = Symbol('ADR_IMPORT_STORAGE')
export const XLSX_MEDIA_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const MINUTE_MS = 60_000
type Preview = Awaited<ReturnType<AdrImportPreview['preview']>>

@Injectable()
export class AdrImportUploads {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(ADR_IMPORT_STORAGE) private readonly storage: ObjectStorage,
    @Inject(AdrImportPreview) private readonly previews: AdrImportPreview,
  ) {}

  async reserve(actor: Subject, sizeBytes: number) {
    requireAdrImportAuthor(actor)
    if (!this.storage.available)
      throw new DomainError('storage-unavailable', 'ADR 업로드 저장소가 설정되지 않았습니다')
    const uploadId = randomUUID()
    const objectKey = `adr-import/${actor.userId}/${uploadId}`
    const createdAt = new Date()
    const expiresAt = new Date(createdAt.getTime() + 15 * MINUTE_MS)
    const signed = await this.storage.uploadUrl(objectKey, XLSX_MEDIA_TYPE, sizeBytes)
    await this.db.client.adrImportUpload.create({
      data: {
        id: uploadId,
        objectKey,
        createdBy: actor.userId,
        createdAt,
        expiresAt,
        signedExpiresAt: signed.expiresAt,
        cleanupAfter: new Date(createdAt.getTime() + 24 * 60 * MINUTE_MS),
      },
    })
    return {
      uploadId,
      uploadUrl: signed.url,
      expiresAt: expiresAt.toISOString(),
      signedExpiresAt: signed.expiresAt.toISOString(),
    }
  }

  async preview(actor: Subject, uploadId: string): Promise<Preview> {
    requireAdrImportAuthor(actor)
    return this.db.transaction(async () => {
      const [matched] = await this.db.client.$queryRaw<{ id: string }[]>`
        SELECT id FROM adr_import_upload
        WHERE id = ${uploadId}::uuid AND created_by = ${actor.userId}::uuid
        FOR UPDATE
      `
      if (!matched) throw new DomainError('not-found', '업로드 요청을 찾을 수 없습니다')
      const upload = await this.db.client.adrImportUpload.findUniqueOrThrow({ where: { id: matched.id } })
      if (upload.expiresAt.getTime() <= Date.now())
        throw new DomainError('conflict', '업로드 요청이 만료되었습니다. 파일을 다시 올려 주세요')
      if (upload.previewResult) return upload.previewResult as unknown as Preview
      const bytes = await this.storage.read(upload.objectKey, ADR_IMPORT_FILE_LIMIT)
      if (!bytes) throw new DomainError('conflict', '업로드한 파일이 없습니다. 파일을 다시 올려 주세요')
      const result = await this.previews.preview(actor, bytes, upload.id)
      if ('importId' in result) {
        await this.db.client.adrImportUpload.update({
          where: { id: upload.id },
          data: { previewResult: result },
        })
      }
      return result
    })
  }
}
