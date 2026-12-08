import { webLinks } from '@tig/rules'
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common'
import { hasRole, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { orNullIfMissing } from '../../../shared/errors/missing.js'
import { EventBus } from '../../../shared/events/in-process-dispatcher.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { InboxService } from '../../inbox/index.js'
import { formatCitation } from '../domain/artifact-code.js'
import { ArtifactReader } from './artifact-reader.js'

/** 원본이 바뀌어 복사본 담당자가 확인할 일(053) */
export const SOURCE_CHANGED = 'source_changed'

/** 복사본이 가리키는 원본(053). 원본을 볼 수 없으면 인용만 보인다 */
export interface ArtifactSourceView {
  code: string
  type: string
  /** 볼 수 없으면 null */
  title: string | null
  /** 복사한 원본 판 */
  copiedVersionNo: number
  /** 담당자가 확인한 원본 판 */
  ackedVersionNo: number
  /** 원본의 현재 승인 판 */
  approvedVersionNo: number | null
  deprecated: boolean
  /** 확인한 판보다 새 판이 승인됐다 — 복사본 화면에 알림 표시 */
  changed: boolean
  /** 확인함을 누를 수 있다(복사본 담당자·관리자) */
  canAck: boolean
}

/**
 * 복사본의 출처 관리(053 "이 내용으로 새 초안"). 출처는 산출물 열(derived_from_*)에 고정 판으로 남기고,
 * 원본에 새 판이 승인되거나 원본이 폐기되면 복사본 담당자에게 알린다. 확인함은 확인한 판을 올려 표시를 끈다.
 */
@Injectable()
export class ArtifactSources implements OnModuleInit {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(EventBus) private readonly events: EventBus,
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
  ) {}

  onModuleInit(): void {
    this.events.on('artifact.version_approved', ({ artifactId, code, versionNo }) =>
      this.notifyCopies(artifactId, `${code}에 새 판(${formatCitation(code, versionNo)})이 승인되었습니다`),
    )
    this.events.on('artifact.deprecated', ({ artifactId, code }) =>
      this.notifyCopies(artifactId, `${code}이 폐기되었습니다`),
    )
  }

  /** 새로 만든 복사본에 출처를 남긴다. 복사한 판을 확인한 판으로 둔다 */
  async link(code: string, source: { code: string; versionNo: number }): Promise<void> {
    const from = await this.db.client.artifact.findUniqueOrThrow({
      where: { code: source.code },
      select: { id: true },
    })
    await this.db.client.artifact.update({
      where: { code },
      data: {
        derivedFromId: from.id,
        derivedFromVersionNo: source.versionNo,
        derivedFromAckedNo: source.versionNo,
      },
    })
    await this.audit.record({
      action: 'artifact.copied',
      targetType: 'artifact',
      targetId: code,
      after: { source: formatCitation(source.code, source.versionNo) },
    })
  }

  async of(actor: Subject, code: string): Promise<ArtifactSourceView | null> {
    await this.reader.visible(actor, code)
    const row = await this.copyRow(code)
    if (!row.derivedFrom || row.derivedFromVersionNo === null) return null
    const source = row.derivedFrom
    const seen = await orNullIfMissing(this.reader.visible(actor, source.code))
    const acked = row.derivedFromAckedNo ?? row.derivedFromVersionNo
    return {
      code: source.code,
      type: source.type,
      title: seen ? (seen.artifact.approved?.title ?? seen.artifact.latest.title) : null,
      copiedVersionNo: row.derivedFromVersionNo,
      ackedVersionNo: acked,
      approvedVersionNo: source.approvedVersionNo,
      deprecated: source.lifecycle === 'deprecated',
      changed: source.approvedVersionNo !== null && source.approvedVersionNo > acked,
      canAck: row.ownerId === actor.userId || hasRole(actor, 'admin'),
    }
  }

  /** 원본의 현재 승인 판까지 확인했다고 기록하고, 확인할 일을 끝낸다 */
  async ack(actor: Subject, code: string): Promise<void> {
    await this.reader.visible(actor, code)
    const row = await this.copyRow(code)
    if (!row.derivedFrom) throw new DomainError('not-found', '복사 출처 없음')
    if (row.ownerId !== actor.userId && !hasRole(actor, 'admin'))
      throw new DomainError('forbidden', '복사본 담당자만 확인할 수 있습니다')
    const current = row.derivedFrom.approvedVersionNo ?? row.derivedFromVersionNo ?? 1
    await this.db.transaction(async () => {
      if ((row.derivedFromAckedNo ?? 0) < current) {
        await this.db.client.artifact.update({ where: { code }, data: { derivedFromAckedNo: current } })
        await this.audit.record({
          action: 'artifact.source_acknowledged',
          targetType: 'artifact',
          targetId: code,
          before: { ackedVersionNo: row.derivedFromAckedNo },
          after: { ackedVersionNo: current, source: row.derivedFrom?.code },
        })
      }
      await this.inbox.completeWorkItems({ kind: SOURCE_CHANGED, sourceArtifactId: row.id })
    })
  }

  private async copyRow(code: string) {
    const row = await this.db.client.artifact.findUnique({
      where: { code },
      select: {
        id: true,
        ownerId: true,
        derivedFromVersionNo: true,
        derivedFromAckedNo: true,
        derivedFrom: { select: { code: true, type: true, approvedVersionNo: true, lifecycle: true } },
      },
    })
    if (!row) throw new DomainError('not-found', '산출물 없음')
    return row
  }

  private async notifyCopies(sourceId: string, what: string): Promise<void> {
    const copies = await this.db.client.artifact.findMany({
      where: { derivedFromId: sourceId, lifecycle: 'active' },
      select: { id: true, code: true, type: true, ownerId: true },
    })
    for (const copy of copies) {
      // 확인 전 알림이 쌓이지 않게 이전 것을 끝내고 새로 건다
      await this.inbox.completeWorkItems({ kind: SOURCE_CHANGED, sourceArtifactId: copy.id })
      await this.inbox.assign({
        assigneeId: copy.ownerId,
        kind: SOURCE_CHANGED,
        sourceArtifactId: copy.id,
        reason: `${what} — ${copy.code}에 반영할지 확인`,
        title: `${copy.code}의 원본 ${what}`,
        link: webLinks.artifact(copy.type, copy.code),
      })
      await this.audit.record({
        action: 'artifact.source_changed',
        targetType: 'artifact',
        targetId: copy.code,
        after: { what },
      })
    }
  }
}
