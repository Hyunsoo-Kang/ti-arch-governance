import { Inject, Injectable } from '@nestjs/common'
import { z } from 'zod'
import { Prisma } from '../../../generated/prisma/client.js'
import { ARCHITECT_AREAS, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { etagOf } from '../../artifacts/index.js'
import { SUBJECT_READER, type SubjectReader } from '../../users/index.js'
import { scopeDivisions, scopeSchema } from '../domain/adr-body.js'
import { adrCreationIsProposal } from './adr-scope.js'
import { AdrWriter } from './adr-writer.js'

const RESULT_TTL_MS = 24 * 60 * 60 * 1000
const strings = z.array(z.string())
const payloadSchema = z
  .array(
    z.object({
      adrKey: z.string(),
      row: z.number().int().min(2),
      create: z.object({ title: z.string(), area: z.enum(ARCHITECT_AREAS), scope: scopeSchema }),
      draft: z.object({
        title: z.string(),
        scope: scopeSchema,
        context: z.string(),
        drivers: strings,
        options: z.array(
          z.object({ name: z.string(), description: z.string(), pros: strings, cons: strings }),
        ),
        decision: z.object({ optionKey: z.string(), rationale: z.string() }).nullable(),
        consequences: z.object({ positive: strings, negative: strings, risks: strings }),
        systemIds: z.array(z.uuid()),
        technologyIds: z.array(z.uuid()),
        grounds: strings,
        supersedes: strings,
      }),
    }),
  )
  .min(1)
  .max(10)

const resultSchema = z
  .array(
    z.object({
      adrKey: z.string(),
      row: z.number().int(),
      code: z.string(),
      versionNo: z.number().int(),
      proposal: z.boolean(),
    }),
  )
  .min(1)
  .max(10)

@Injectable()
export class AdrImportCommit {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(AdrWriter) private readonly writer: AdrWriter,
    @Inject(SUBJECT_READER) private readonly subjects: SubjectReader,
  ) {}

  async commit(actor: Subject, importId: string): Promise<z.infer<typeof resultSchema>> {
    return this.db.transaction(async () => {
      const [matched] = await this.db.client.$queryRaw<{ id: string }[]>`
        SELECT id FROM adr_import_batch
        WHERE id = ${importId}::uuid AND created_by = ${actor.userId}::uuid
        FOR UPDATE
      `
      if (!matched) throw new DomainError('not-found', '일괄 등록 요청을 찾을 수 없습니다')
      const batch = await this.db.client.adrImportBatch.findUniqueOrThrow({ where: { id: matched.id } })
      if (batch.expiresAt.getTime() <= Date.now())
        throw new DomainError('conflict', '일괄 등록 요청이 만료되었습니다', {
          errors: [
            { field: 'importId', message: '미리보기 또는 결과가 만료되었습니다. ADR 목록을 확인해 주세요' },
          ],
        })
      if (batch.status === 'committed') return resultSchema.parse(batch.result)

      const currentActor = await this.subjects.load(actor.userId)
      if (!currentActor?.active) throw new DomainError('forbidden', 'ADR 작성 권한 없음')
      const rows = payloadSchema.parse(batch.payload)
      for (const row of rows)
        adrCreationIsProposal(currentActor, row.create.area, scopeDivisions(row.create.scope))
      await this.checkCatalog(rows)

      const result: z.infer<typeof resultSchema> = []
      for (const row of rows) {
        const { code, proposal } = await this.writer.create(currentActor, row.create)
        const version = await this.db.client.artifactVersion.findFirstOrThrow({
          where: { artifact: { code }, versionNo: 1 },
          select: { version: true, versionNo: true },
        })
        await this.writer.saveDraft(currentActor, code, version.versionNo, etagOf(version.version), row.draft)
        result.push({ adrKey: row.adrKey, row: row.row, code, versionNo: version.versionNo, proposal })
      }

      const now = new Date()
      await this.db.client.adrImportBatch.update({
        where: { id: batch.id },
        data: {
          status: 'committed',
          payload: Prisma.DbNull,
          result,
          committedAt: now,
          expiresAt: new Date(now.getTime() + RESULT_TTL_MS),
        },
      })
      return result
    })
  }

  private async checkCatalog(rows: z.infer<typeof payloadSchema>): Promise<void> {
    const systemIds = [...new Set(rows.flatMap(({ draft }) => draft.systemIds))]
    const technologyIds = [...new Set(rows.flatMap(({ draft }) => draft.technologyIds))]
    const [systemCount, technologyCount] = await Promise.all([
      this.db.client.system.count({ where: { id: { in: systemIds }, active: true, mergedIntoId: null } }),
      this.db.client.technology.count({
        where: { id: { in: technologyIds }, active: true, mergedIntoId: null },
      }),
    ])
    if (systemCount !== systemIds.length || technologyCount !== technologyIds.length)
      throw new DomainError('conflict', '대상 시스템 또는 관련 기술이 변경되었습니다', {
        errors: [
          { field: 'file', message: '대상 시스템 또는 관련 기술이 변경됐습니다. 파일을 다시 검증해 주세요' },
        ],
      })
  }
}
