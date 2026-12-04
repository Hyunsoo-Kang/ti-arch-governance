import { webLinks } from '@tig/rules'
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common'
import { EventBus } from '../../../shared/events/in-process-dispatcher.js'
import { AuditRecorder } from '../../audit/index.js'
import { InboxService } from '../../inbox/index.js'
import { formatCitation } from '../domain/artifact-code.js'
import { ARTIFACT_REPOSITORY, type ArtifactRepository, type Downstream } from './artifact.repository.js'
import { NEEDS_REVIEW } from './artifact-kernel.service.js'

const EVERY_VERSION = 2_147_483_647

function byArtifact(rows: readonly Downstream[]): Downstream[] {
  return [...new Map(rows.map((row) => [row.artifactId, row])).values()]
}

@Injectable()
export class OnVersionApproved implements OnModuleInit {
  constructor(
    @Inject(EventBus) private readonly events: EventBus,
    @Inject(ARTIFACT_REPOSITORY) private readonly artifacts: ArtifactRepository,
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
  ) {}

  onModuleInit(): void {
    this.events.on('artifact.version_approved', (event) => this.propagate(event))
    this.events.on('artifact.deprecated', (event) => this.warnDeprecated(event))
  }

  private async propagate(event: { artifactId: string; code: string; versionNo: number }): Promise<void> {
    const now = new Date()
    const flagged = await this.artifacts.flagReferences(event.artifactId, event.versionNo, now)
    if (flagged.length === 0) return
    await this.artifacts.flagVersionsNeedingReview(
      flagged.filter((row) => row.approved).map((row) => row.versionId),
      now,
    )
    const upstream = formatCitation(event.code, event.versionNo)
    for (const row of byArtifact(flagged)) {
      await this.inbox.assign({
        assigneeId: row.ownerId,
        kind: NEEDS_REVIEW,
        sourceArtifactId: row.artifactId,
        reason: `${upstream} 승인으로 ${row.code} 재검토 필요`,
        title: `${row.code}이 참조하는 ${event.code}에 새 버전(${upstream})이 승인되었습니다`,
        link: webLinks.artifact(row.type, row.code),
      })
      await this.audit.record({
        action: 'artifact.needs_review_flagged',
        targetType: 'artifact',
        targetId: row.code,
        after: { upstream, citation: formatCitation(row.code, row.versionNo) },
      })
    }
  }

  private async warnDeprecated(event: {
    artifactId: string
    code: string
    replacementCode: string | null
  }): Promise<void> {
    const now = new Date()
    const flagged = await this.artifacts.flagReferences(event.artifactId, EVERY_VERSION, now)
    await this.artifacts.flagVersionsNeedingReview(
      flagged.filter((row) => row.approved).map((row) => row.versionId),
      now,
    )
    // 커널 알림이라 산출물 종류를 가리지 않는다(원칙·기준선·ADR 공통)
    const instead = event.replacementCode ? ` 대체: ${event.replacementCode}` : ''
    for (const row of byArtifact(await this.artifacts.downstream(event.artifactId))) {
      await this.inbox.assign({
        assigneeId: row.ownerId,
        kind: NEEDS_REVIEW,
        sourceArtifactId: row.artifactId,
        reason: `${event.code} 폐기로 ${row.code} 재검토 필요.${instead}`,
        title: `${row.code}이 참조하는 ${event.code}이 폐기되었습니다.${instead}`,
        link: webLinks.artifact(row.type, row.code),
      })
      await this.audit.record({
        action: 'artifact.needs_review_flagged',
        targetType: 'artifact',
        targetId: row.code,
        after: { upstream: event.code, deprecated: true, replacementCode: event.replacementCode },
      })
    }
  }
}
