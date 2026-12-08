import { webLinks } from '@tig/rules'
import { REASON_MIN as RETURN_REASON_MIN } from '@tig/rules'
import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea, DivisionCode, Subject } from '../../../shared/authz/index.js'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { ArtifactKernel, ArtifactReader } from '../../artifacts/index.js'
import { InboxService } from '../../inbox/index.js'
import { insideArea, REVIEW_REPOSITORY, type ReviewRepository } from '../../reviews/index.js'
import { ArchitectDirectory } from '../../users/index.js'
import { isAdrArchitect } from './adr-access.js'
import { type AdrArtifact, AdrLoader } from './adr-loader.js'
import { ADR_WORK } from './adr-work-kinds.js'

const NOTIFY_REASON_MAX = 80

/** 제안(공통개발·수행팀이 만든 ADR)을 아키텍트가 넘겨받거나 돌려보낸다(FR-001a, ADR-0021). */
@Injectable()
export class AdrProposals {
  constructor(
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(AdrLoader) private readonly loader: AdrLoader,
    @Inject(ArchitectDirectory) private readonly architects: ArchitectDirectory,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  async announce(
    code: string,
    artifactId: string,
    area: ArchitectArea,
    divisions: readonly DivisionCode[],
  ): Promise<void> {
    for (const architect of await this.architects.architects(area, divisions, { admins: false }))
      await this.inbox.assign({
        assigneeId: architect.userId,
        kind: ADR_WORK.proposalWaiting,
        sourceArtifactId: artifactId,
        reason: 'ADR 제안 넘겨받기 대기',
        title: `${code} ADR 제안을 넘겨받아 검토를 진행해 주세요`,
        link: webLinks.artifact('ADR', code),
      })
  }

  /** 같은 범위·영역 아키텍트가 담당자가 된다. 제안 작성자는 편집자로 남는다(FR-001). */
  async takeover(actor: Subject, code: string): Promise<void> {
    await insideArea('ADR', () =>
      this.db.transaction(async () => {
        const { artifact } = await this.reader.visible(actor, code)
        if (artifact.snapshot.type !== 'ADR' || artifact.snapshot.lifecycle !== 'active')
          throw new DomainError('not-found', 'ADR 없음')
        await this.requireUnownedProposal(actor, artifact, '이 ADR을 넘겨받을 권한 없음')
        const proposerId = artifact.snapshot.ownerId
        await this.kernel.transferOwner(actor, code, actor.userId)
        await this.reviews.addEditor(artifact.latest.id, proposerId)
        await this.closeAndNotify(artifact, proposerId, `${code} 제안을 아키텍트가 넘겨받았습니다`)
      }),
    )
  }

  /** 사유와 함께 제안 초안을 폐기하고 작성자에게 알린다. */
  async returnProposal(actor: Subject, code: string, reason: string): Promise<void> {
    const trimmed = reason.trim()
    if (trimmed.length < RETURN_REASON_MIN)
      throw invalidField('reason', `사유를 ${RETURN_REASON_MIN}자 이상 적어 주세요`)
    await insideArea('ADR', () =>
      this.db.transaction(async () => {
        const { artifact } = await this.reader.visible(actor, code)
        if (artifact.snapshot.type !== 'ADR' || artifact.snapshot.lifecycle !== 'active' || artifact.approved)
          throw new DomainError('not-found', 'ADR 없음')
        await this.requireUnownedProposal(actor, artifact, '이 제안을 돌려보낼 권한 없음')
        await this.kernel.deprecate(actor, code, `제안 돌려보냄: ${trimmed}`)
        await this.closeAndNotify(
          artifact,
          artifact.snapshot.ownerId,
          `${code} 제안이 돌려보내졌습니다: ${trimmed.slice(0, NOTIFY_REASON_MAX)}`,
        )
        await this.audit.record({
          action: 'adr.proposal_returned',
          targetType: 'artifact',
          targetId: code,
          after: { reason: trimmed },
        })
      }),
    )
  }

  private async requireUnownedProposal(
    actor: Subject,
    artifact: AdrArtifact,
    forbidden: string,
  ): Promise<void> {
    const area = await this.loader.areaOf(artifact)
    if (!isAdrArchitect(actor, area, artifact.snapshot.divisionCodes))
      throw new DomainError('forbidden', forbidden)
    if (await this.loader.ownerIsArchitect(artifact, area))
      throw new DomainError('conflict', '이미 아키텍트가 담당자임')
  }

  private async closeAndNotify(artifact: AdrArtifact, recipientId: string, title: string): Promise<void> {
    await this.inbox.completeWorkItems({
      kind: ADR_WORK.proposalWaiting,
      sourceArtifactId: artifact.snapshot.id,
    })
    await this.inbox.notify({
      recipientId,
      kind: ADR_WORK.proposalWaiting,
      title,
      link: webLinks.artifact('ADR', artifact.snapshot.code),
    })
  }
}
