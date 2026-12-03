import { Inject, Injectable, Logger } from '@nestjs/common'
import { Prisma } from '../../../generated/prisma/client.js'
import { Database } from '../../../shared/prisma/transaction.js'
import type { ObjectStorage } from '../../../shared/storage/object-storage.js'
import { ADR_IMPORT_STORAGE } from './adr-import-uploads.js'

const UPLOAD_CLEANUP_CONCURRENCY = 8

@Injectable()
export class AdrImportCleanup {
  private readonly logger = new Logger(AdrImportCleanup.name)

  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(ADR_IMPORT_STORAGE) private readonly storage: ObjectStorage,
  ) {}

  async run(): Promise<{ deleted: number; cleanedUploads: number; failedUploads: number }> {
    const now = new Date()
    const { count } = await this.db.client.adrImportBatch.deleteMany({
      where: { expiresAt: { lte: now } },
    })
    const uploads = await this.db.client.adrImportUpload.findMany({
      where: {
        cleanedAt: null,
        cleanupAfter: { lte: now },
        signedExpiresAt: { lte: now },
        expiresAt: { lte: now },
      },
      orderBy: [{ cleanupAfter: 'asc' }, { id: 'asc' }],
      select: { id: true, objectKey: true },
    })
    let cleanedUploads = 0
    let failedUploads = 0
    for (let offset = 0; offset < uploads.length; offset += UPLOAD_CLEANUP_CONCURRENCY) {
      const results = await Promise.allSettled(
        uploads.slice(offset, offset + UPLOAD_CLEANUP_CONCURRENCY).map(async ({ id, objectKey }) => {
          if (!this.storage.available) throw new Error('ADR 업로드 저장소가 설정되지 않았습니다')
          await this.storage.remove(objectKey, AbortSignal.timeout(5000))
          const updated = await this.db.client.adrImportUpload.updateMany({
            where: { id, cleanedAt: null },
            data: { cleanedAt: new Date(), previewResult: Prisma.DbNull },
          })
          return updated.count
        }),
      )
      for (const result of results) {
        if (result.status === 'fulfilled') cleanedUploads += result.value
        else failedUploads += 1
      }
    }
    if (failedUploads) this.logger.warn(`임시 ADR 업로드 정리 실패 ${failedUploads}건`)
    return { deleted: count, cleanedUploads, failedUploads }
  }
}
