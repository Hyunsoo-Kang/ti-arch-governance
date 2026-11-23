import { randomUUID } from 'node:crypto'
import { Inject, Injectable } from '@nestjs/common'
import { hasRole, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { AuditRecorder } from '../../audit/index.js'
import { ArtifactReader, formatCitation, userRef, type UserRefView } from '../../artifacts/index.js'

/** ADR 하나 반출(FR-031). 반출 권한: 아키텍트·플랫폼 관리자. 반출은 감사에 남는다. */
@Injectable()
export class AdrExports {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
  ) {}

  async export(
    actor: Subject,
    code: string,
    versionNo: number,
  ): Promise<{ exportId: string; exportedAt: string; exporter: UserRefView }> {
    const allowed = actor.active && (hasRole(actor, 'admin') || hasRole(actor, 'architect'))
    if (!allowed) throw new DomainError('forbidden', '반출 권한 없음')
    const { artifact, versions } = await this.reader.visible(actor, code)
    const version = versions.find((v) => v.versionNo === versionNo)
    if (artifact.snapshot.type !== 'ADR' || !version?.approvedAt)
      throw new DomainError('not-found', 'ADR 없음')
    const exportId = randomUUID()
    const exportedAt = new Date()
    await this.audit.record({
      action: 'adr.exported',
      targetType: 'export',
      targetId: exportId,
      after: { exportId, citation: formatCitation(code, versionNo) },
    })
    const users = await this.reader.users([actor.userId])
    return { exportId, exportedAt: exportedAt.toISOString(), exporter: userRef(users, actor.userId) }
  }
}
