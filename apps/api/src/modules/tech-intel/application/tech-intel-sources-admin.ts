import { Inject, Injectable } from '@nestjs/common'
import { requireAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'

/** 관리자가 기술의 출처(endoflife.date 제품·OSV 패키지)를 정한다. 정하면 자동 연결이 덮어쓰지 않고, 둘 다 비우면 다시 자동 */
@Injectable()
export class TechIntelSourcesAdmin {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
  ) {}

  async set(
    actor: Subject,
    technologyId: string,
    input: { eolProduct?: string | null | undefined; osvPackage?: string | null | undefined },
  ) {
    requireAdmin(actor, 'technology.manage')
    return this.db.transaction(async () => {
      const before = await this.db.client.technology.findUnique({
        where: { id: technologyId },
        select: { eolProduct: true, osvPackage: true, intelPinned: true },
      })
      if (!before) throw new DomainError('not-found', '기술 없음')
      const eolProduct = input.eolProduct === undefined ? before.eolProduct : input.eolProduct
      const osvPackage = input.osvPackage === undefined ? before.osvPackage : input.osvPackage
      const pinned = eolProduct !== null || osvPackage !== null
      const after = await this.db.client.technology.update({
        where: { id: technologyId },
        data: { eolProduct, osvPackage, intelPinned: pinned },
        select: { eolProduct: true, osvPackage: true, intelPinned: true },
      })
      // 출처가 바뀌면 이전 출처로 모은 취약점은 맞지 않는다
      if (after.osvPackage !== before.osvPackage)
        await this.db.client.technologyVulnerability.deleteMany({ where: { technologyId } })
      if (after.eolProduct !== before.eolProduct)
        await this.db.client.technologyIntel.deleteMany({ where: { technologyId } })
      await this.audit.record({
        action: 'technology.intel_source_set',
        targetType: 'technology',
        targetId: technologyId,
        before,
        after,
      })
      return { eolProduct: after.eolProduct, osvPackage: after.osvPackage, pinned: after.intelPinned }
    })
  }
}
