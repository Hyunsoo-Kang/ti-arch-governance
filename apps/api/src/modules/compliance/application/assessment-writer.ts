import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { kstToday } from '../../../shared/time/date.js'
import { AuditRecorder } from '../../audit/index.js'
import { ArtifactKernel, ArtifactReader, formatCitation } from '../../artifacts/index.js'
import { InboxService } from '../../inbox/index.js'
import { insideArea } from '../../reviews/index.js'
import { alignItems, type CmpBody, CMP_SCHEMA, checkBody, checkTitle, summaryOf } from '../domain/cmp-body.js'
import { checkReason } from '../domain/reason.js'
import { AssessmentRepository, type SystemRow } from '../infrastructure/prisma-assessment.repository.js'
import type { LineVersionRow, TemplateVersionRow } from '../infrastructure/prisma-template.repository.js'
import { canJudge, canReassign } from './access.js'
import { AssessmentAssignees } from './assessment-assignees.js'
import { AssessmentCarryOver } from './assessment-carry-over.js'
import { AssessmentGrounds } from './assessment-grounds.js'
import { AssessmentLoader } from './assessment-loader.js'
import { EvidenceCitations } from './citations.js'
import { assessmentLink, CMP_ASSIGNED, CMP_REJECTED, CMP_SELF_RETURNED, CMP_SELF_SUBMITTED } from './kinds.js'
import { Technologies } from './technologies.js'

export interface CreateAssessmentInput {
  system: SystemRow
  campaign: { id: string; name: string; dueOn: Date } | null
  templateId: string
  templateVersion: TemplateVersionRow
  line: LineVersionRow
  assessorId: string
  selfCheckerId: string | null
  title?: string | undefined
}

interface AssigneePatch {
  assessorId?: string
  selfCheckerId?: string | null
}

/**
 * 평가 생성·담당 변경·재평가·폐기(US1·US3·US8, research C2~C7). 커널 공개 API만 쓰고, 평가 행·버전 행·근거 항목·
 * 증빙 인용은 같은 트랜잭션에서 맞춘다.
 */
@Injectable()
export class AssessmentWriter {
  constructor(
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(AssessmentLoader) private readonly loader: AssessmentLoader,
    @Inject(AssessmentRepository) private readonly store: AssessmentRepository,
    @Inject(AssessmentAssignees) private readonly assignees: AssessmentAssignees,
    @Inject(AssessmentCarryOver) private readonly carryOver: AssessmentCarryOver,
    @Inject(AssessmentGrounds) private readonly grounds: AssessmentGrounds,
    @Inject(Technologies) private readonly technologies: Technologies,
    @Inject(EvidenceCitations) private readonly citations: EvidenceCitations,
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  /**
   * 평가 생성(FR-006·FR-008): 커널 CMP(부문 = 시스템 소속 부문, 작성자 = 평가 담당, 담당자 = 자가 점검 담당) →
   * 평가 행·v1 초안·버전 행(평가표·결재선 틀 버전 고정) → 근거 커널 참조·기준선 항목 번호.
   */
  async create(input: CreateAssessmentInput): Promise<{ code: string }> {
    return insideArea('CMP', () =>
      this.db.transaction(async () => {
        const { system } = input
        const assessor = await this.assignees.checkAssessor(input.assessorId, system)
        await this.assignees.checkSelfChecker(input.selfCheckerId, system)
        const body = await this.initialBody(input)
        const title = checkTitle(input.title?.trim() || defaultTitle(input))
        const { code } = await this.kernel.create(assessor, {
          type: 'CMP',
          architectArea: null,
          divisionCodes: [system.divisionCode],
          title,
          summary: summaryOf(body),
          body,
          bodySchema: CMP_SCHEMA,
          ownerId: input.selfCheckerId ?? input.assessorId,
        })
        const { artifact } = await this.reader.unchecked(code)
        const target = { code, versionNo: 1, versionId: artifact.latest.id }
        await this.storeRows(input, artifact.snapshot.id, target.versionId)
        await this.grounds.sync(assessor, target, input.templateVersion.items, body)
        await this.citations.sync(assessor, target, body, null)
        await this.recordCreated(code, input)
        await this.notifyCreated(input, code, title, artifact.snapshot.id)
        return { code }
      }),
    )
  }

  /** 담당 변경(FR-009): 같은 부문 아키텍트·관리자. 새 담당에게 할 일 */
  async reassign(
    actor: Subject,
    code: string,
    input: { assessorId?: string | undefined; selfCheckerId?: string | null | undefined },
  ): Promise<void> {
    await insideArea('CMP', () =>
      this.db.transaction(async () => {
        const { artifact } = await this.loader.loadLatest(actor, code)
        const row = await this.loader.requireRow(artifact.snapshot.id)
        const system = await this.loader.requireSystem(row.systemId)
        if (!canReassign(actor, system.divisionCode))
          throw new DomainError('forbidden', '담당을 바꿀 권한 없음')
        const patch = await this.assigneePatch(input, row, system)
        if (Object.keys(patch).length === 0) return
        await this.store.setAssignees(artifact.snapshot.id, patch)
        const owner =
          (patch.selfCheckerId !== undefined ? patch.selfCheckerId : row.selfCheckerId) ??
          patch.assessorId ??
          row.assessorId
        await this.kernel.transferOwner(actor, code, owner)
        for (const [userId, label] of [
          [patch.assessorId, '평가'],
          [patch.selfCheckerId, '자가 점검'],
        ] as const)
          if (userId)
            await this.inbox.assign({
              assigneeId: userId,
              kind: CMP_ASSIGNED,
              sourceArtifactId: artifact.snapshot.id,
              reason: `${label} 담당`,
              title: `${code} ${artifact.latest.title} ${label}을 맡았습니다`,
              link: assessmentLink(code),
            })
        await this.audit.record({
          action: 'cmp_assessment.assignees_changed',
          targetType: 'artifact',
          targetId: code,
          before: { assessorId: row.assessorId, selfCheckerId: row.selfCheckerId },
          after: patch,
        })
      }),
    )
  }

  /**
   * 재평가(FR-038): 승인본에서 새 버전 초안. 응답·판정·기술·예외를 복사하고, 평가표·결재선 틀 고정은 유지하며,
   * 기준선 대조를 다시 계산한다. 자가 점검 제출 상태는 새로 시작한다.
   */
  async revise(actor: Subject, code: string): Promise<{ versionNo: number; created: boolean }> {
    return insideArea('CMP', () =>
      this.db.transaction(async () => {
        const { artifact } = await this.loader.loadLatest(actor, code)
        const approved = artifact.approved
        if (!approved || artifact.snapshot.lifecycle !== 'active')
          throw new DomainError('conflict', '승인된 평가만 재평가할 수 있음')
        const row = await this.loader.requireRow(artifact.snapshot.id)
        const system = await this.loader.requireSystem(row.systemId)
        if (!canJudge(actor, system.divisionCode)) throw new DomainError('forbidden', '평가 편집 권한 없음')
        const meta = await this.loader.requireVersionMeta(approved.id)
        const result = await this.kernel.revise(actor, code)
        if (!result.created) return result
        const { artifact: next } = await this.reader.unchecked(code)
        const draft = next.latest
        const templateVersion = await this.loader.requireTemplateVersion(meta.templateVersionId)
        const copied = checkBody(
          approved.body,
          templateVersion.items.map((i) => i.no),
        )
        const body = await this.carryOver.currentCitationsOnly(
          await this.technologies.reconcile(copied, system),
        )
        await this.kernel.editDraft(
          actor,
          code,
          draft.versionNo,
          draft.lock,
          { title: draft.title, summary: summaryOf(body), body },
          { quiet: true },
        )
        await this.store.createVersion({
          versionId: draft.id,
          templateVersionId: meta.templateVersionId,
          lineVersionId: meta.lineVersionId,
          selfByArchitect: row.selfCheckerId === null,
        })
        const target = { code, versionNo: draft.versionNo, versionId: draft.id }
        await this.grounds.sync(actor, target, templateVersion.items, body, true)
        await this.citations.sync(actor, target, body, null)
        await this.audit.record({
          action: 'cmp_assessment.revised',
          targetType: 'artifact',
          targetId: code,
          after: { citation: formatCitation(code, draft.versionNo) },
        })
        return result
      }),
    )
  }

  /** 미승인 평가 폐기(FR-039): 시스템 부문 아키텍트, 사유. 폐기 후 같은 (회차, 시스템)에 새 평가를 만들 수 있다 */
  async discard(actor: Subject, code: string, reason: string): Promise<void> {
    const text = checkReason(reason, '폐기 사유를 10자 이상 적어 주세요')
    await insideArea('CMP', () =>
      this.db.transaction(async () => {
        const { artifact } = await this.loader.loadLatest(actor, code)
        if (artifact.approved) throw new DomainError('conflict', '승인된 적 있는 평가는 폐기할 수 없음')
        const row = await this.loader.requireRow(artifact.snapshot.id)
        const system = await this.loader.requireSystem(row.systemId)
        if (!canJudge(actor, system.divisionCode))
          throw new DomainError('forbidden', '시스템 부문 아키텍트만 폐기할 수 있음')
        if (artifact.latest.status === 'in_review')
          throw new DomainError('conflict', '결재 중인 평가는 철회한 뒤 폐기할 수 있음')
        await this.kernel.deprecate(actor, code, text, null)
        await this.store.discard(artifact.snapshot.id, new Date())
        for (const kind of [CMP_ASSIGNED, CMP_SELF_SUBMITTED, CMP_SELF_RETURNED, CMP_REJECTED])
          await this.inbox.completeWorkItems({ kind, sourceArtifactId: artifact.snapshot.id })
        await this.audit.record({
          action: 'cmp_assessment.discarded',
          targetType: 'artifact',
          targetId: code,
          after: { reason: text },
        })
      }),
    )
  }

  private async initialBody(input: CreateAssessmentInput): Promise<CmpBody> {
    const empty: CmpBody = {
      schema: CMP_SCHEMA,
      technologies: await this.technologies.initial(input.system.id),
      removedTechnologies: [],
      baselineItems: [],
      nextBaselineNo: 1,
      items: alignItems(
        [],
        input.templateVersion.items.map((i) => i.no),
        [],
      ),
    }
    const reconciled = await this.technologies.reconcile(empty, input.system)
    return this.carryOver.prefill(reconciled, input.system)
  }

  private async storeRows(
    input: CreateAssessmentInput,
    artifactId: string,
    versionId: string,
  ): Promise<void> {
    await this.store.create({
      artifactId,
      systemId: input.system.id,
      campaignId: input.campaign?.id ?? null,
      templateId: input.templateId,
      assessorId: input.assessorId,
      selfCheckerId: input.selfCheckerId,
    })
    await this.store.createVersion({
      versionId,
      templateVersionId: input.templateVersion.id,
      lineVersionId: input.line.id,
      selfByArchitect: input.selfCheckerId === null,
    })
  }

  private async recordCreated(code: string, input: CreateAssessmentInput): Promise<void> {
    await this.audit.record({
      action: 'cmp_assessment.created',
      targetType: 'artifact',
      targetId: code,
      after: {
        systemId: input.system.id,
        campaignId: input.campaign?.id ?? null,
        templateVersionNo: input.templateVersion.versionNo,
        approvalLineVersionNo: input.line.versionNo,
        assessorId: input.assessorId,
        selfCheckerId: input.selfCheckerId,
      },
    })
  }

  private async notifyCreated(
    input: CreateAssessmentInput,
    code: string,
    title: string,
    artifactId: string,
  ): Promise<void> {
    const userIds = new Set([input.assessorId, ...(input.selfCheckerId ? [input.selfCheckerId] : [])])
    for (const userId of userIds) {
      const role = userId === input.selfCheckerId ? '자가 점검' : '평가'
      await this.inbox.assign({
        assigneeId: userId,
        kind: CMP_ASSIGNED,
        sourceArtifactId: artifactId,
        reason: `${role} 담당`,
        title: `${code} ${title} ${role}을 맡았습니다`,
        link: assessmentLink(code),
        dueAt: input.campaign?.dueOn ?? null,
      })
    }
  }

  private async assigneePatch(
    input: { assessorId?: string | undefined; selfCheckerId?: string | null | undefined },
    current: { assessorId: string; selfCheckerId: string | null },
    system: SystemRow,
  ): Promise<AssigneePatch> {
    const patch: AssigneePatch = {}
    if (input.assessorId !== undefined && input.assessorId !== current.assessorId) {
      await this.assignees.checkAssessor(input.assessorId, system)
      patch.assessorId = input.assessorId
    }
    if (input.selfCheckerId !== undefined && input.selfCheckerId !== current.selfCheckerId) {
      await this.assignees.checkSelfChecker(input.selfCheckerId, system)
      patch.selfCheckerId = input.selfCheckerId
    }
    return patch
  }
}

function defaultTitle(input: CreateAssessmentInput): string {
  const { system, campaign } = input
  return campaign ? `${system.name} · ${campaign.name}` : `${system.name} · 수시 ${kstToday()}`
}
