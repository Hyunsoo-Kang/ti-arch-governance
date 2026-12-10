import { Inject, Injectable } from '@nestjs/common'
import type {
  ArchitectArea,
  ArtifactAction,
  ArtifactType,
  DivisionCode,
  Subject,
} from '../../../shared/authz/index.js'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import { EventBus } from '../../../shared/events/in-process-dispatcher.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { InboxService } from '../../inbox/index.js'
import { Artifact, type DraftContent, normalizeDivisions, type VersionState } from '../domain/artifact.js'
import { formatCitation, formatCode, parseCitation, requiresArea } from '../domain/artifact-code.js'
import { checkClearComment } from '../domain/needs-review.js'
import { projectOutOfScope } from '../domain/artifact-project.js'
import { ensureReferenceable, type ReferenceRelation } from '../domain/reference.js'
import { TRANSITION_RULES, type TransitionRules } from '../domain/transition-rule.js'
import { APPROVING_STATUSES, type VersionStatus } from '../domain/version-status.js'
import { can, recordDenial, resourceOf } from './artifact-access.js'
import {
  ARTIFACT_REPOSITORY,
  type ArtifactRepository,
  ID_COUNTER,
  type IdCounter,
} from './artifact.repository.js'

declare module '../../../shared/events/in-process-dispatcher.js' {
  interface DomainEventMap {
    'artifact.version_approved': {
      artifactId: string
      code: string
      versionNo: number
      previousVersionNo: number | null
    }
    'artifact.deprecated': { artifactId: string; code: string; replacementCode: string | null }
  }
}

export const NEEDS_REVIEW = 'needs_review'

export interface CreateArtifactInput extends DraftContent {
  type: ArtifactType
  architectArea: ArchitectArea | null
  divisionCodes: readonly DivisionCode[]
  ownerId?: string
}

@Injectable()
export class ArtifactKernel {
  constructor(
    @Inject(ARTIFACT_REPOSITORY) private readonly artifacts: ArtifactRepository,
    @Inject(ID_COUNTER) private readonly ids: IdCounter,
    @Inject(TRANSITION_RULES) private readonly rules: TransitionRules,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(EventBus) private readonly events: EventBus,
    @Inject(Database) private readonly db: Database,
  ) {}

  async create(actor: Subject, input: CreateArtifactInput): Promise<{ code: string; versionNo: number }> {
    if (requiresArea(input.type) !== (input.architectArea !== null)) {
      const message = requiresArea(input.type)
        ? '이 유형은 영역이 필요합니다'
        : '이 유형은 영역을 지정하지 않습니다'
      throw invalidField('architectArea', message)
    }
    const ownerId = input.ownerId ?? actor.userId
    this.require(actor, 'artifact.write', {
      type: input.type,
      architectArea: input.architectArea,
      divisionCodes: normalizeDivisions(input.divisionCodes),
      authorId: actor.userId,
      ownerId,
      participantIds: [],
      approved: false,
    })
    return this.db.transaction(async () => {
      await this.artifacts.ensureDivisions(input.divisionCodes)
      const code = formatCode(
        input.type,
        input.architectArea,
        await this.ids.next(input.type, input.architectArea),
      )
      const now = new Date()
      const artifact = Artifact.create({ ...input, code, authorId: actor.userId, ownerId }, now)
      await this.artifacts.save(artifact)
      await this.record('artifact.created', code, undefined, {
        citation: formatCitation(code, 1),
        title: input.title,
        divisionCodes: artifact.snapshot.divisionCodes,
      })
      return { code, versionNo: 1 }
    })
  }

  async editDraft(
    actor: Subject,
    code: string,
    versionNo: number,
    lock: number,
    changes: Partial<DraftContent>,
    options: { quiet?: boolean } = {},
  ): Promise<void> {
    await this.db.transaction(async () => {
      const artifact = await this.load(actor, code, versionNo)
      this.require(actor, 'artifact.write', resourceOf(artifact.snapshot, artifact.version(versionNo)))
      const before = artifact.version(versionNo)
      const snapshot = { title: before.title, summary: before.summary }
      const reopened = artifact.editDraft(versionNo, lock, changes)
      await this.artifacts.save(artifact)
      if (reopened)
        await this.record(
          'artifact.transitioned',
          code,
          { status: 'rejected' },
          { citation: formatCitation(code, versionNo), status: 'draft', reason: '반려본 수정' },
        )
      if (options.quiet) return
      await this.record('artifact.draft_edited', code, snapshot, {
        citation: formatCitation(code, versionNo),
        fields: Object.keys(changes),
      })
    })
  }

  /** 개정(승인본 필수). basedOn: 새 초안이 복사한 승인본 — 영역이 참조·행을 옮길 때 쓴다 */
  async revise(
    actor: Subject,
    code: string,
  ): Promise<{ versionNo: number; created: boolean; basedOn: string }> {
    return this.db.transaction(async () => {
      const artifact = await this.load(actor, code)
      this.require(actor, 'artifact.write', resourceOf(artifact.snapshot, artifact.latest))
      const before = artifact.snapshot.latestVersionNo
      const { draft, base } = artifact.revise(actor.userId, new Date())
      const created = draft.versionNo > before
      if (created) {
        await this.artifacts.save(artifact)
        await this.record('artifact.revised', code, undefined, {
          citation: formatCitation(code, draft.versionNo),
        })
      }
      return { versionNo: draft.versionNo, created, basedOn: base.id }
    })
  }

  async transition(
    actor: Subject,
    code: string,
    versionNo: number,
    to: VersionStatus,
    reason: string | null = null,
  ): Promise<void> {
    await this.db.transaction(async () => {
      const artifact = await this.load(actor, code, versionNo)
      const version = artifact.version(versionNo)
      const from = version.status
      const resource = resourceOf(artifact.snapshot, version)
      const action: ArtifactAction =
        APPROVING_STATUSES.includes(to) || to === 'rejected' ? 'artifact.review' : 'artifact.write'
      artifact.transition(
        versionNo,
        to,
        {
          actorId: actor.userId,
          references: await this.artifacts.referenceTargets(version.id),
          guards: {
            policy: () => this.require(actor, action, resource),
            rule: () =>
              this.rules.check({
                type: artifact.snapshot.type,
                code,
                versionNo,
                from,
                to,
                actor,
                resource,
                reason,
                bodySchema: version.bodySchema,
              }),
          },
        },
        new Date(),
      )
      await this.artifacts.save(artifact)
      // 새 승인본이 서면 이전 승인본에 붙었던 재검토 필요는 끝난 일이다(할 일이 남아 있으면 영영 안 닫힌다)
      if (APPROVING_STATUSES.includes(to))
        await this.inbox.completeWorkItems({ kind: NEEDS_REVIEW, sourceArtifactId: artifact.snapshot.id })
      await this.record(
        'artifact.transitioned',
        code,
        { status: from },
        {
          citation: formatCitation(code, versionNo),
          status: to,
          reason,
        },
      )
      await this.dispatch(artifact)
    })
  }

  /** 재검토 완료. 의견 규칙은 여기 한 곳에서 본다(field: 그 엔드포인트 계약의 필드 이름) */
  async clearNeedsReview(
    actor: Subject,
    code: string,
    versionNo: number,
    comment: string,
    field: 'reason' | 'comment',
  ): Promise<void> {
    const reason = checkClearComment(comment, field)
    await this.db.transaction(async () => {
      const artifact = await this.load(actor, code, versionNo)
      const version = artifact.version(versionNo)
      this.require(actor, 'artifact.metadata', resourceOf(artifact.snapshot, version))
      if (artifact.clearNeedsReview(versionNo)) await this.artifacts.save(artifact)
      await this.artifacts.clearReferenceFlags(version.id)
      await this.inbox.completeWorkItems({ kind: NEEDS_REVIEW, sourceArtifactId: artifact.snapshot.id })
      await this.record('artifact.review_cleared', code, undefined, {
        citation: formatCitation(code, versionNo),
        reason,
      })
    })
  }

  /** 승인 버전에 재검토 필요를 붙인다(영역 사유: 퇴출 기한 경과 등). 할 일은 호출 모듈이 만든다. */
  async flagNeedsReview(
    target: { code: string; versionNo: number; versionId: string },
    reason: string,
  ): Promise<boolean> {
    return this.db.transaction(async () => {
      const flagged = await this.artifacts.flagVersionsNeedingReview([target.versionId], new Date())
      if (flagged.length === 0) return false
      await this.record('artifact.needs_review_flagged', target.code, undefined, {
        citation: formatCitation(target.code, target.versionNo),
        reason,
      })
      return true
    })
  }

  async setParticipants(
    actor: Subject,
    code: string,
    versionNo: number,
    userIds: readonly string[],
  ): Promise<void> {
    await this.db.transaction(async () => {
      const artifact = await this.load(actor, code, versionNo)
      const version = artifact.version(versionNo)
      this.require(actor, 'artifact.write', resourceOf(artifact.snapshot, version))
      const before = [...version.participantIds]
      artifact.setParticipants(versionNo, userIds)
      await this.artifacts.save(artifact)
      await this.record(
        'artifact.participants_set',
        code,
        { participants: before },
        {
          citation: formatCitation(code, versionNo),
          participants: [...new Set(userIds)],
        },
      )
    })
  }

  async addReference(
    actor: Subject,
    from: { code: string; versionNo: number },
    target: string,
    relation: ReferenceRelation,
  ): Promise<string> {
    const citation = parseCitation(target)
    if (!citation)
      throw new DomainError('validation', '인용 형식이 아님', {
        errors: [{ field: 'target', message: 'CODE@vN 형식' }],
      })
    return this.db.transaction(async () => {
      const source = await this.load(actor, from.code, from.versionNo)
      const version = source.version(from.versionNo)
      this.require(actor, 'artifact.metadata', resourceOf(source.snapshot, version))
      const upstream = await this.load(actor, citation.code, citation.versionNo)
      const pinned = upstream.version(citation.versionNo)
      ensureReferenceable({ lifecycle: upstream.snapshot.lifecycle, status: pinned.status })
      const id = await this.artifacts.addReference({
        fromVersionId: version.id,
        toArtifactId: upstream.snapshot.id,
        toVersionNo: citation.versionNo,
        relation,
        createdBy: actor.userId,
      })
      if (version.status !== 'draft')
        await this.record('artifact.reference_added', from.code, undefined, {
          from: formatCitation(from.code, from.versionNo),
          to: target,
          relation,
        })
      return id
    })
  }

  async setReferences(
    actor: Subject,
    from: { code: string; versionNo: number },
    relation: ReferenceRelation,
    targets: readonly string[],
  ): Promise<void> {
    await this.db.transaction(async () => {
      const source = await this.load(actor, from.code, from.versionNo)
      const version = source.version(from.versionNo)
      this.require(actor, 'artifact.metadata', resourceOf(source.snapshot, version))
      const current = await this.db.client.artifactReference.findMany({
        where: { fromVersionId: version.id, relation },
        select: { id: true, toVersionNo: true, to: { select: { code: true } } },
      })
      const wanted = new Set(targets)
      for (const ref of current) {
        const citation = formatCitation(ref.to.code, ref.toVersionNo)
        if (wanted.has(citation)) wanted.delete(citation)
        else await this.removeReference(actor, ref.id)
      }
      for (const target of wanted) await this.addReference(actor, from, target, relation)
    })
  }

  async removeReference(actor: Subject, referenceId: string): Promise<void> {
    await this.db.transaction(async () => {
      const reference = await this.artifacts.findReference(referenceId)
      if (!reference) throw new DomainError('not-found', '참조 없음')
      const owner = await this.db.client.artifactVersion.findUniqueOrThrow({
        where: { id: reference.fromVersionId },
        select: { versionNo: true, status: true, artifact: { select: { code: true } } },
      })
      const source = await this.load(actor, owner.artifact.code, owner.versionNo)
      this.require(actor, 'artifact.metadata', resourceOf(source.snapshot, source.version(owner.versionNo)))
      await this.artifacts.removeReference(referenceId)
      if (owner.status !== 'draft')
        await this.record('artifact.reference_removed', owner.artifact.code, { referenceId }, undefined)
    })
  }

  async deprecate(
    actor: Subject,
    code: string,
    reason: string,
    replacementCode: string | null = null,
  ): Promise<void> {
    await this.db.transaction(async () => {
      const artifact = await this.load(actor, code)
      const version = artifact.approved ?? artifact.latest
      const resource = resourceOf(artifact.snapshot, version)
      this.require(actor, 'artifact.review', resource)
      this.rules.check({
        type: artifact.snapshot.type,
        code,
        versionNo: version.versionNo,
        from: version.status,
        to: 'deprecated',
        actor,
        resource,
        reason,
        bodySchema: version.bodySchema,
      })
      artifact.deprecate(replacementCode)
      await this.artifacts.save(artifact)
      // 폐기된 산출물은 재검토할 대상이 아니다
      await this.inbox.completeWorkItems({ kind: NEEDS_REVIEW, sourceArtifactId: artifact.snapshot.id })
      await this.record(
        'artifact.deprecated',
        code,
        { lifecycle: 'active' },
        { lifecycle: 'deprecated', reason, replacementCode },
      )
      await this.dispatch(artifact)
    })
  }

  async setDivisions(actor: Subject, code: string, divisionCodes: readonly DivisionCode[]): Promise<void> {
    await this.db.transaction(async () => {
      const artifact = await this.load(actor, code)
      const before = artifact.snapshot.divisionCodes
      await this.artifacts.ensureDivisions(divisionCodes)
      artifact.setDivisions(divisionCodes)
      if (!artifact.divisionsChanged) return
      await this.artifacts.save(artifact)
      await this.record(
        'artifact.divisions_changed',
        code,
        { divisionCodes: before },
        { divisionCodes: artifact.snapshot.divisionCodes },
      )
    })
  }

  /**
   * 고객사 범위 산출물의 고객사(artifact_client)를 맞춘다(053). 목록의 고객사 필터만 쓰고 권한·판정은 본문 범위를 본다.
   * 같으면 아무것도 하지 않는다
   */
  async setClients(actor: Subject, code: string, clientIds: readonly string[]): Promise<void> {
    await this.db.transaction(async () => {
      const artifact = await this.load(actor, code)
      const id = artifact.snapshot.id
      const before = (
        await this.db.client.artifactClient.findMany({
          where: { artifactId: id },
          select: { clientId: true },
        })
      )
        .map((r) => r.clientId)
        .sort()
      const after = [...new Set(clientIds)].sort()
      if (before.length === after.length && before.every((c, i) => c === after[i])) return
      await this.db.client.artifactClient.deleteMany({ where: { artifactId: id } })
      if (after.length > 0)
        await this.db.client.artifactClient.createMany({
          data: after.map((clientId) => ({ artifactId: id, clientId })),
        })
      await this.record('artifact.clients_changed', code, { clientIds: before }, { clientIds: after })
      if (artifact.snapshot.type === 'PRN') await this.unlinkOutOfScopeProject(id, code, after)
    })
  }

  /** 067 원칙 범위에서 프로젝트 고객사가 빠지면 프로젝트 연결을 푼다(저장을 막지 않는다) */
  private async unlinkOutOfScopeProject(
    id: string,
    code: string,
    clientIds: readonly string[],
  ): Promise<void> {
    const row = await this.db.client.artifact.findUniqueOrThrow({
      where: { id },
      select: { project: { select: { code: true, clientId: true, division: { select: { code: true } } } } },
    })
    if (!row.project || !projectOutOfScope(row.project.clientId, clientIds)) return
    await this.db.client.artifact.update({ where: { id }, data: { projectId: null } })
    await this.record(
      'artifact.project_changed',
      code,
      { project: `${row.project.division.code}/${row.project.code}` },
      { project: null, reason: 'client_out_of_scope' },
    )
  }

  /** 담당자를 바꾼다(ADR 제안 넘겨받기 등). 자격 판정은 호출 모듈이 한다(ADR-0021). */
  async transferOwner(actor: Subject, code: string, ownerId: string): Promise<void> {
    await this.db.transaction(async () => {
      const artifact = await this.load(actor, code)
      const before = artifact.snapshot.ownerId
      if (!artifact.transferOwner(ownerId)) return
      await this.artifacts.save(artifact)
      await this.record('artifact.owner_transferred', code, { ownerId: before }, { ownerId })
    })
  }

  private async load(actor: Subject, code: string, versionNo?: number): Promise<Artifact> {
    const artifact = await this.artifacts.load(code)
    const version: Readonly<VersionState> | null =
      artifact && versionNo !== undefined
        ? (artifact.versions.find((v) => v.versionNo === versionNo) ?? null)
        : (artifact?.latest ?? null)
    const visible =
      artifact &&
      version &&
      artifact.versions.some((v) => can(actor, 'artifact.read', resourceOf(artifact.snapshot, v)))
    if (!artifact || !version || !visible) {
      await recordDenial(this.db, this.audit, code, versionNo ?? null)
      throw new DomainError('not-found', '산출물 없음')
    }
    return artifact
  }

  private require(actor: Subject, action: ArtifactAction, resource: Parameters<typeof can>[2]): void {
    if (!can(actor, action, resource)) throw new DomainError('forbidden', `${action} 권한 없음`)
  }

  private record(action: string, code: string, before: unknown, after: unknown) {
    return this.audit.record({ action, targetType: 'artifact', targetId: code, before, after })
  }

  private async dispatch(artifact: Artifact): Promise<void> {
    for (const event of artifact.pullEvents()) {
      if (event.type === 'ArtifactVersionApproved') {
        await this.events.emit('artifact.version_approved', {
          artifactId: event.artifactId,
          code: event.code,
          versionNo: event.versionNo,
          previousVersionNo: event.previousVersionNo,
        })
      } else {
        await this.events.emit('artifact.deprecated', {
          artifactId: event.artifactId,
          code: event.code,
          replacementCode: event.replacementCode,
        })
      }
    }
  }
}
