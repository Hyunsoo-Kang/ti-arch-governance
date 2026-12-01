import { createHash } from 'node:crypto'
import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { ArtifactKernel, ArtifactReader, formatCitation } from '../../artifacts/index.js'
import { InboxService } from '../../inbox/index.js'
import { insideArea, REVIEW_REPOSITORY, type ReviewRepository } from '../../reviews/index.js'
import { SUBJECT_READER, type SubjectReader } from '../../users/index.js'
import {
  judgmentIssues,
  normalizeExceptions,
  rulesOf,
  selfIssues,
  unansweredRequired,
} from '../domain/answers.js'
import { isDivisionArchitect, isDivisionMember } from '../domain/campaign.js'
import {
  alignItems,
  type CitationRef,
  type CmpBody,
  CMP_SCHEMA,
  checkBody,
  checkTitle,
  citationRefText,
  type ItemRow,
  type JudgmentPart,
  type SelfPart,
  summaryOf,
} from '../domain/cmp-body.js'
import { exceptionGroundKey, isExpired, kstToday } from '../domain/exception.js'
import { type GroundRef, groundText, type TemplateItem } from '../domain/templates.js'
import {
  AssessmentRepository,
  type AssessmentRow,
  type SystemRow,
} from '../infrastructure/prisma-assessment.repository.js'
import {
  type LineVersionRow,
  TemplateRepository,
  type TemplateVersionRow,
} from '../infrastructure/prisma-template.repository.js'
import { canJudge, canReassign, canSelfCheck } from './access.js'
import { EvidenceCitations } from './citations.js'
import { Grounds, parseGroundCitation } from './grounds.js'
import { assessmentLink, CMP_ASSIGNED, CMP_REJECTED, CMP_SELF_RETURNED, CMP_SELF_SUBMITTED } from './kinds.js'
import { type TechnologyChange, Technologies } from './technologies.js'

type Loaded = Awaited<ReturnType<ArtifactReader['visible']>>
export type AssessmentArtifact = Loaded['artifact']
export type AssessmentVersionState = Loaded['versions'][number]

const EDITABLE = new Set(['draft', 'rejected'])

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

export interface SelfInput {
  key: string
  self: {
    answer: SelfPart['answer']
    note?: string | undefined
    links?: SelfPart['links']
    citations?: CitationRef[]
  }
}

export type ExceptionInput =
  null | { kind: 'adr'; adr: CitationRef } | { kind: 'own'; reason: string; expiresOn: string }

export interface JudgmentInput {
  key: string
  judgment?:
    | { value: JudgmentPart['value']; note?: string | undefined; citations?: CitationRef[] | undefined }
    | undefined
  exception?: ExceptionInput | undefined
}

function invalid(field: string, message: string, data?: Record<string, unknown>): DomainError {
  return new DomainError('validation', message, { errors: [{ field, message }], ...(data ? { data } : {}) })
}

function lockOf(ifMatch: string | undefined): number {
  const lock = Number(ifMatch?.replaceAll('"', ''))
  if (!ifMatch || !Number.isInteger(lock)) throw invalid('If-Match', 'If-Match 헤더가 필요합니다')
  return lock
}

const bodyHash = (body: unknown): string => createHash('sha256').update(JSON.stringify(body)).digest('hex')

/** 평가표 항목 근거 + 기준선 대조 인용 → 근거 목록 */
export function groundsOfBody(templateItems: readonly TemplateItem[], body: CmpBody): GroundRef[] {
  const result = new Map<string, GroundRef>()
  for (const item of templateItems) for (const g of item.grounds) result.set(groundText(g), g)
  for (const b of body.baselineItems) {
    const g = parseGroundCitation(b.citation)
    if (g) result.set(groundText(g), g)
  }
  return [...result.values()]
}

/**
 * 평가 작성(US1·US2·US4·US3·US8, research C2~C7). 커널 공개 API만 쓰고, 평가 행·버전 행·근거 항목·증빙 인용은
 * 같은 트랜잭션에서 맞춘다. 역할마다 고칠 수 있는 칸은 서버가 강제한다(C5).
 */
@Injectable()
export class AssessmentWriter {
  constructor(
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(AssessmentRepository) private readonly store: AssessmentRepository,
    @Inject(TemplateRepository) private readonly templates: TemplateRepository,
    @Inject(Technologies) private readonly technologies: Technologies,
    @Inject(Grounds) private readonly grounds: Grounds,
    @Inject(EvidenceCitations) private readonly citations: EvidenceCitations,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(SUBJECT_READER) private readonly subjects: SubjectReader,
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
        const assessor = await this.checkAssessor(input.assessorId, system)
        await this.checkSelfChecker(input.selfCheckerId, system)
        let body: CmpBody = {
          schema: CMP_SCHEMA,
          technologies: await this.technologies.initial(system.id),
          removedTechnologies: [],
          baselineItems: [],
          nextBaselineNo: 1,
          items: alignItems(
            [],
            input.templateVersion.items.map((i) => i.no),
            [],
          ),
        }
        body = await this.technologies.reconcile(body, system)
        body = await this.prefill(body, system)
        const title = checkTitle(
          input.title?.trim() ||
            (input.campaign
              ? `${system.name} · ${input.campaign.name}`
              : `${system.name} · 수시 ${kstToday()}`),
        )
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
        const version = artifact.latest
        await this.store.create({
          artifactId: artifact.snapshot.id,
          systemId: system.id,
          campaignId: input.campaign?.id ?? null,
          templateId: input.templateId,
          assessorId: input.assessorId,
          selfCheckerId: input.selfCheckerId,
        })
        await this.store.createVersion({
          versionId: version.id,
          templateVersionId: input.templateVersion.id,
          lineVersionId: input.line.id,
          selfByArchitect: input.selfCheckerId === null,
        })
        await this.syncGrounds(
          assessor,
          { code, versionNo: 1, versionId: version.id },
          input.templateVersion.items,
          body,
        )
        await this.citations.sync(assessor, { code, versionNo: 1, versionId: version.id }, body, null)
        await this.audit.record({
          action: 'cmp_assessment.created',
          targetType: 'artifact',
          targetId: code,
          after: {
            systemId: system.id,
            campaignId: input.campaign?.id ?? null,
            templateVersionNo: input.templateVersion.versionNo,
            approvalLineVersionNo: input.line.versionNo,
            assessorId: input.assessorId,
            selfCheckerId: input.selfCheckerId,
          },
        })
        for (const userId of new Set([
          input.assessorId,
          ...(input.selfCheckerId ? [input.selfCheckerId] : []),
        ]))
          await this.inbox.assign({
            assigneeId: userId,
            kind: CMP_ASSIGNED,
            sourceArtifactId: artifact.snapshot.id,
            reason: userId === input.selfCheckerId ? '자가 점검 담당' : '평가 담당',
            title: `${code} ${title} ${userId === input.selfCheckerId ? '자가 점검' : '평가'}을 맡았습니다`,
            link: assessmentLink(code),
            dueAt: input.campaign?.dueOn ?? null,
          })
        return { code }
      }),
    )
  }

  /** 자가 점검 저장(FR-010·FR-015·FR-019, C5): items[].self와 사용 기술만 덮어쓴다 */
  async saveSelfCheck(
    actor: Subject,
    code: string,
    versionNo: number,
    ifMatch: string | undefined,
    change: { items?: readonly SelfInput[] | undefined; technologies?: TechnologyChange | undefined },
  ): Promise<void> {
    const lock = lockOf(ifMatch)
    await insideArea('CMP', () =>
      this.db.transaction(async () => {
        const ctx = await this.loadEditable(actor, code, versionNo)
        if (!canSelfCheck(actor, ctx.row, ctx.division))
          throw new DomainError('forbidden', '자가 점검 담당만 자가 점검을 고칠 수 있음')
        if (ctx.meta.selfSubmittedAt)
          throw new DomainError('self-check-locked', '자가 점검을 제출해 고칠 수 없음')
        this.checkLock(ctx.version, lock)
        let next = this.mergeSelf(ctx.body, change.items ?? [])
        if (change.technologies) next = await this.applyTechnologies(next, change.technologies, ctx.system)
        const rule = rulesOf(ctx.templateVersion.items)
        const issues = selfIssues(next.items, rule)
        if (issues.length > 0)
          throw invalid(
            `items.${issues[0]?.key}.${issues[0]?.field}`,
            issues[0]?.message ?? '자가 점검을 확인해 주세요',
            {
              items: issues,
            },
          )
        await this.write(actor, ctx, next, lock)
        if (!ctx.row.selfCheckerId && !ctx.meta.selfByArchitect)
          await this.store.updateVersion(ctx.version.id, { selfByArchitect: true })
        if (await this.reviews.addEditor(ctx.version.id, actor.userId))
          await this.audit.record({
            action: 'cmp_assessment.self_check_edited',
            targetType: 'artifact',
            targetId: code,
            after: { citation: formatCitation(code, versionNo), bodyHash: bodyHash(next) },
          })
      }),
    )
  }

  /** 자가 점검 제출(FR-011): 필수 미응답이 있으면 막고, 응답을 잠그고 평가 담당에게 할 일 */
  async submitSelfCheck(actor: Subject, code: string, versionNo: number): Promise<void> {
    await insideArea('CMP', () =>
      this.db.transaction(async () => {
        const ctx = await this.loadEditable(actor, code, versionNo)
        if (!canSelfCheck(actor, ctx.row, ctx.division))
          throw new DomainError('forbidden', '자가 점검 담당만 제출할 수 있음')
        if (ctx.meta.selfSubmittedAt) throw new DomainError('self-check-locked', '이미 제출함')
        const rule = rulesOf(ctx.templateVersion.items)
        const unanswered = unansweredRequired(ctx.body.items, rule)
        const issues = selfIssues(ctx.body.items, rule)
        const problems = [
          ...(unanswered.length > 0
            ? [{ code: 'required-unanswered', message: '필수 항목에 응답해 주세요', itemKeys: unanswered }]
            : []),
          ...(issues.length > 0
            ? [
                {
                  code: 'answer-invalid',
                  message: issues[0]?.message ?? '',
                  itemKeys: issues.map((i) => i.key),
                },
              ]
            : []),
        ]
        if (problems.length > 0)
          throw new DomainError('not-ready', problems[0]?.message ?? '제출할 수 없음', { data: { problems } })
        await this.store.updateVersion(ctx.version.id, {
          selfSubmittedAt: new Date(),
          selfSubmittedBy: actor.userId,
        })
        await this.reviews.addEditor(ctx.version.id, actor.userId)
        for (const kind of [CMP_ASSIGNED, CMP_SELF_RETURNED])
          await this.inbox.completeWorkItems({
            kind,
            sourceArtifactId: ctx.artifact.snapshot.id,
            assigneeId: actor.userId,
          })
        await this.inbox.assign({
          assigneeId: ctx.row.assessorId,
          kind: CMP_SELF_SUBMITTED,
          sourceArtifactId: ctx.artifact.snapshot.id,
          reason: '자가 점검 제출',
          title: `${formatCitation(code, versionNo)} 자가 점검이 제출되었습니다. 판정해 주세요`,
          link: assessmentLink(code),
        })
        await this.audit.record({
          action: 'cmp_assessment.self_check_submitted',
          targetType: 'artifact',
          targetId: code,
          after: { citation: formatCitation(code, versionNo), bodyHash: bodyHash(ctx.body) },
        })
      }),
    )
  }

  /** 보완 요청(FR-011, US2-4): 제출을 풀고 자가 점검 담당에게 할 일 */
  async returnSelfCheck(actor: Subject, code: string, versionNo: number, reason: string): Promise<void> {
    const text = reason.trim()
    if (text.length < 10 || text.length > 2000)
      throw invalid('reason', '보완 요청 사유를 10자 이상 적어 주세요')
    await insideArea('CMP', () =>
      this.db.transaction(async () => {
        const ctx = await this.loadEditable(actor, code, versionNo)
        if (!canJudge(actor, ctx.division))
          throw new DomainError('forbidden', '평가 담당만 보완을 요청할 수 있음')
        if (!ctx.meta.selfSubmittedAt || !ctx.row.selfCheckerId)
          throw new DomainError('conflict', '제출된 자가 점검이 없음')
        await this.store.updateVersion(ctx.version.id, { selfSubmittedAt: null, selfSubmittedBy: null })
        await this.inbox.completeWorkItems({
          kind: CMP_SELF_SUBMITTED,
          sourceArtifactId: ctx.artifact.snapshot.id,
        })
        await this.inbox.assign({
          assigneeId: ctx.row.selfCheckerId,
          kind: CMP_SELF_RETURNED,
          sourceArtifactId: ctx.artifact.snapshot.id,
          reason: text,
          title: `${formatCitation(code, versionNo)} 자가 점검 보완 요청: ${text}`,
          link: assessmentLink(code),
        })
        await this.audit.record({
          action: 'cmp_assessment.self_check_returned',
          targetType: 'artifact',
          targetId: code,
          after: { citation: formatCitation(code, versionNo), reason: text },
        })
      }),
    )
  }

  /** 판정 저장(FR-013·FR-014·FR-021·FR-023, C5): items[].judgment·exception과 사용 기술만 덮어쓴다 */
  async saveJudgment(
    actor: Subject,
    code: string,
    versionNo: number,
    ifMatch: string | undefined,
    change: { items?: readonly JudgmentInput[] | undefined; technologies?: TechnologyChange | undefined },
  ): Promise<void> {
    const lock = lockOf(ifMatch)
    await insideArea('CMP', () =>
      this.db.transaction(async () => {
        const ctx = await this.loadEditable(actor, code, versionNo)
        if (!canJudge(actor, ctx.division))
          throw new DomainError('forbidden', '시스템 부문 아키텍트만 판정할 수 있음')
        if (ctx.row.selfCheckerId && !ctx.meta.selfSubmittedAt)
          throw new DomainError('self-check-pending', '자가 점검 제출 전')
        this.checkLock(ctx.version, lock)
        let next = this.mergeJudgment(ctx.body, change.items ?? [])
        if (change.technologies) next = await this.applyTechnologies(next, change.technologies, ctx.system)
        next = { ...next, items: normalizeExceptions(next.items) }
        const issues = judgmentIssues(next.items, kstToday())
        if (issues.length > 0)
          throw invalid(
            `items.${issues[0]?.key}.${issues[0]?.field}`,
            issues[0]?.message ?? '판정을 확인해 주세요',
            {
              items: issues,
            },
          )
        await this.write(actor, ctx, next, lock)
        if (await this.reviews.addEditor(ctx.version.id, actor.userId))
          await this.audit.record({
            action: 'cmp_assessment.judgment_edited',
            targetType: 'artifact',
            targetId: code,
            after: { citation: formatCitation(code, versionNo), bodyHash: bodyHash(next) },
          })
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
        const { artifact } = await this.loadLatest(actor, code)
        const row = await this.requireRow(artifact.snapshot.id)
        const system = await this.requireSystem(row.systemId)
        if (!canReassign(actor, system.divisionCode))
          throw new DomainError('forbidden', '담당을 바꿀 권한 없음')
        const patch: { assessorId?: string; selfCheckerId?: string | null } = {}
        if (input.assessorId !== undefined && input.assessorId !== row.assessorId) {
          await this.checkAssessor(input.assessorId, system)
          patch.assessorId = input.assessorId
        }
        if (input.selfCheckerId !== undefined && input.selfCheckerId !== row.selfCheckerId) {
          await this.checkSelfChecker(input.selfCheckerId, system)
          patch.selfCheckerId = input.selfCheckerId
        }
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
        const { artifact } = await this.loadLatest(actor, code)
        const approved = artifact.approved
        if (!approved || artifact.snapshot.lifecycle !== 'active')
          throw new DomainError('conflict', '승인된 평가만 재평가할 수 있음')
        const row = await this.requireRow(artifact.snapshot.id)
        const system = await this.requireSystem(row.systemId)
        if (!canJudge(actor, system.divisionCode)) throw new DomainError('forbidden', '평가 편집 권한 없음')
        const meta = await this.store.version(approved.id)
        if (!meta) throw new DomainError('not-found', '평가 버전 없음')
        const result = await this.kernel.revise(actor, code)
        if (!result.created) return result
        const { artifact: next } = await this.reader.unchecked(code)
        const draft = next.latest
        const templateVersion = await this.requireTemplateVersion(meta.templateVersionId)
        let body = checkBody(
          approved.body,
          templateVersion.items.map((i) => i.no),
        )
        body = await this.currentCitationsOnly(await this.technologies.reconcile(body, system))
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
        await this.syncGrounds(actor, target, templateVersion.items, body, true)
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
    const text = reason.trim()
    if (text.length < 10 || text.length > 2000) throw invalid('reason', '폐기 사유를 10자 이상 적어 주세요')
    await insideArea('CMP', () =>
      this.db.transaction(async () => {
        const { artifact } = await this.loadLatest(actor, code)
        if (artifact.approved) throw new DomainError('conflict', '승인된 적 있는 평가는 폐기할 수 없음')
        const row = await this.requireRow(artifact.snapshot.id)
        const system = await this.requireSystem(row.systemId)
        if (!canJudge(actor, system.divisionCode))
          throw new DomainError('forbidden', '시스템 부문 아키텍트만 폐기할 수 있음')
        if (['in_review'].includes(artifact.latest.status))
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

  /* ---------- 읽기·공용 ---------- */

  async loadLatest(actor: Subject, code: string) {
    const { artifact, versions } = await this.reader.visible(actor, code)
    if (artifact.snapshot.type !== 'CMP') throw new DomainError('not-found', '평가 없음')
    return { artifact, versions }
  }

  async load(actor: Subject, code: string, versionNo: number) {
    const { artifact, versions } = await this.loadLatest(actor, code)
    const version = versions.find((v) => v.versionNo === versionNo)
    if (!version) throw new DomainError('not-found', '버전 없음')
    return { artifact, version }
  }

  async requireRow(artifactId: string): Promise<AssessmentRow> {
    const row = await this.store.get(artifactId)
    if (!row) throw new DomainError('not-found', '평가 없음')
    return row
  }

  async requireSystem(systemId: string): Promise<SystemRow> {
    const system = await this.store.system(systemId)
    if (!system) throw new DomainError('not-found', '시스템 없음')
    return system
  }

  async requireTemplateVersion(id: string): Promise<TemplateVersionRow> {
    const version = await this.templates.version(id)
    if (!version) throw new DomainError('not-found', '평가표 버전 없음')
    return version
  }

  /** 근거 목록(평가표 항목 근거 + 기준선 대조 인용)을 커널 grounds 참조와 compliance_ground_item에 맞춘다(C6) */
  async syncGrounds(
    actor: Subject,
    target: { code: string; versionNo: number; versionId: string },
    templateItems: readonly TemplateItem[],
    body: CmpBody,
    currentOnly = true,
  ): Promise<void> {
    let grounds = groundsOfBody(templateItems, body)
    if (currentOnly) grounds = (await this.grounds.views(grounds)).filter((g) => !g.retired)
    const versions = [...new Set(grounds.map((g) => formatCitation(g.code, g.versionNo)))]
    await this.kernel.setReferences(
      actor,
      { code: target.code, versionNo: target.versionNo },
      'grounds',
      versions,
    )
    const refs = await this.db.client.artifactReference.findMany({
      where: { fromVersionId: target.versionId, relation: 'grounds' },
      select: { id: true, toVersionNo: true, to: { select: { code: true } } },
    })
    const refOf = new Map(refs.map((r) => [formatCitation(r.to.code, r.toVersionNo), r.id]))
    await this.store.replaceGroundItems(
      target.versionId,
      grounds.flatMap((g) => {
        const referenceId = refOf.get(formatCitation(g.code, g.versionNo))
        return g.itemNo !== undefined && referenceId ? [{ referenceId, itemNo: g.itemNo }] : []
      }),
    )
  }

  /* ---------- 내부 ---------- */

  private async loadEditable(actor: Subject, code: string, versionNo: number) {
    const { artifact, version } = await this.load(actor, code, versionNo)
    if (artifact.snapshot.lifecycle !== 'active') throw new DomainError('conflict', '폐기된 평가')
    if (!EDITABLE.has(version.status) || version.approvedAt)
      throw new DomainError('conflict', '작성 중·반려 버전만 고칠 수 있음')
    const row = await this.requireRow(artifact.snapshot.id)
    const system = await this.requireSystem(row.systemId)
    const meta = await this.store.version(version.id)
    if (!meta) throw new DomainError('not-found', '평가 버전 없음')
    const templateVersion = await this.requireTemplateVersion(meta.templateVersionId)
    const body = checkBody(
      version.body,
      templateVersion.items.map((i) => i.no),
    )
    const division = artifact.snapshot.divisionCodes[0] ?? system.divisionCode
    return { artifact, version, row, system, meta, templateVersion, body, division }
  }

  private checkLock(version: AssessmentVersionState, lock: number): void {
    if (version.lock !== lock)
      throw new DomainError('conflict', '다른 변경이 먼저 저장됨', { data: { etag: `"${version.lock}"` } })
  }

  private async write(
    actor: Subject,
    ctx: Awaited<ReturnType<AssessmentWriter['loadEditable']>>,
    next: CmpBody,
    lock: number,
  ): Promise<void> {
    const code = ctx.artifact.snapshot.code
    const checked = checkBody(
      next,
      ctx.templateVersion.items.map((i) => i.no),
    )
    let currentLock = lock
    if (ctx.version.status === 'rejected') {
      await this.kernel.transition(actor, code, ctx.version.versionNo, 'draft')
      currentLock += 1
    }
    await this.kernel.editDraft(
      actor,
      code,
      ctx.version.versionNo,
      currentLock,
      { title: ctx.version.title, summary: summaryOf(checked), body: checked },
      { quiet: true },
    )
    const target = { code, versionNo: ctx.version.versionNo, versionId: ctx.version.id }
    if (JSON.stringify(checked.baselineItems) !== JSON.stringify(ctx.body.baselineItems))
      await this.syncGrounds(actor, target, ctx.templateVersion.items, checked)
    await this.citations.sync(actor, target, checked, ctx.body)
  }

  private mergeSelf(body: CmpBody, inputs: readonly SelfInput[]): CmpBody {
    const byKey = new Map(inputs.map((i) => [i.key, i]))
    for (const key of byKey.keys())
      if (!body.items.some((i) => i.key === key)) throw invalid('items', `알 수 없는 항목입니다: ${key}`)
    return {
      ...body,
      items: body.items.map((item): ItemRow => {
        const input = byKey.get(item.key)
        if (!input) return item
        return {
          ...item,
          self: {
            answer: input.self.answer,
            note: input.self.note ?? '',
            links: input.self.links ?? [],
            citations: input.self.citations ?? [],
          },
        }
      }),
    }
  }

  private mergeJudgment(body: CmpBody, inputs: readonly JudgmentInput[]): CmpBody {
    const byKey = new Map(inputs.map((i) => [i.key, i]))
    for (const key of byKey.keys())
      if (!body.items.some((i) => i.key === key)) throw invalid('items', `알 수 없는 항목입니다: ${key}`)
    return {
      ...body,
      items: body.items.map((item): ItemRow => {
        const input = byKey.get(item.key)
        if (!input) return item
        const judgment = input.judgment
          ? {
              value: input.judgment.value,
              note: input.judgment.note ?? '',
              citations: input.judgment.citations ?? [],
            }
          : item.judgment
        let exception = item.exception
        if (input.exception !== undefined)
          exception =
            input.exception === null
              ? null
              : input.exception.kind === 'adr'
                ? { kind: 'adr', adr: citationRefText({ ...input.exception.adr, target: 'version' }) }
                : { kind: 'own', reason: input.exception.reason.trim(), expiresOn: input.exception.expiresOn }
        const rest: ItemRow = { ...item }
        delete rest.prefill
        return { ...rest, judgment, exception }
      }),
    }
  }

  private async applyTechnologies(
    body: CmpBody,
    change: TechnologyChange,
    system: SystemRow,
  ): Promise<CmpBody> {
    const applied = await this.technologies.apply(body, change)
    return this.technologies.reconcile(applied, system)
  }

  private async checkAssessor(userId: string, system: SystemRow): Promise<Subject> {
    const subject = await this.subjects.load(userId)
    if (!subject?.active || !isDivisionArchitect(subject, system.divisionCode))
      throw invalid('assessorId', `${system.name}: 평가 담당은 그 부문 아키텍트여야 합니다`)
    return subject
  }

  private async checkSelfChecker(userId: string | null, system: SystemRow): Promise<void> {
    if (userId === null) return
    const subject = await this.subjects.load(userId)
    if (
      !subject?.active ||
      !(
        isDivisionMember(subject, system.divisionCode, 'delivery') ||
        isDivisionArchitect(subject, system.divisionCode)
      )
    )
      throw invalid('selfCheckerId', `${system.name}: 자가 점검 담당은 그 부문 수행팀이어야 합니다`)
  }

  /**
   * 다음 평가 미리 채우기(FR-026, research C13): 같은 시스템 직전 승인 평가의 같은 근거 키 예외.
   * 유효한 예외는 판정 초기값(예외 승인)으로 채우고, 만료된 예외는 안내(prefill.expired)만 붙인다.
   */
  async prefill(body: CmpBody, system: SystemRow, exceptArtifactId?: string): Promise<CmpBody> {
    const previous = await this.store.previousApproved(
      await this.store.systemFamily(system.id),
      exceptArtifactId,
    )
    if (!previous) return body
    const exceptions = await this.store.exceptionsOf(previous.versionId)
    if (exceptions.length === 0) return body
    const today = kstToday()
    const from = formatCitation(previous.code, previous.versionNo)
    const byGround = new Map(exceptions.map((e) => [e.groundKey, e]))
    const baselineOf = new Map(body.baselineItems.map((b) => [`B-${b.no}`, b]))
    const items: ItemRow[] = []
    for (const item of body.items) {
      const key = exceptionGroundKey(item.key, baselineOf.get(item.key))
      const found = byGround.get(key)
      if (!found) {
        items.push(item)
        continue
      }
      const expiresOn = found.expiresOn ? found.expiresOn.toISOString().slice(0, 10) : null
      let expired = isExpired(expiresOn, today)
      let exception: ItemRow['exception'] = null
      if (!expired && found.kind === 'adr' && found.adrArtifactId && found.adrVersionNo) {
        const code = await this.reader.codeOf(found.adrArtifactId)
        const target = code ? await this.reader.unchecked(code).catch(() => null) : null
        if (
          code &&
          target?.artifact.approved?.versionNo === found.adrVersionNo &&
          target.artifact.snapshot.lifecycle === 'active'
        )
          exception = { kind: 'adr', adr: formatCitation(code, found.adrVersionNo) }
        else expired = true
      } else if (!expired && found.kind === 'own' && found.reason && expiresOn)
        exception = { kind: 'own', reason: found.reason, expiresOn }
      const prefilled: ItemRow = { ...item, prefill: { from, expired } }
      if (exception && item.judgment.value === null) {
        prefilled.judgment = { value: 'exception', note: `${from}에서 승인한 예외를 이어 씀`, citations: [] }
        prefilled.exception = exception
      }
      items.push(prefilled)
    }
    return { ...body, items }
  }

  /** 재평가 복사 때 현재 승인 버전이 아닌 증빙 인용은 버린다 */
  private async currentCitationsOnly(body: CmpBody): Promise<CmpBody> {
    const current = async (code: string, versionNo: number) => {
      const target = await this.reader.unchecked(code).catch(() => null)
      return (
        target?.artifact.snapshot.lifecycle === 'active' && target.artifact.approved?.versionNo === versionNo
      )
    }
    const items: ItemRow[] = []
    for (const item of body.items) {
      const keep = async (refs: CitationRef[]) => {
        const result: CitationRef[] = []
        for (const r of refs) if (await current(r.code, r.versionNo)) result.push(r)
        return result
      }
      let exception = item.exception
      if (exception?.kind === 'adr') {
        const [code, v] = exception.adr.split('@v')
        if (!code || !v || !(await current(code, Number(v)))) exception = null
      }
      items.push({
        ...item,
        self: { ...item.self, citations: await keep(item.self.citations) },
        judgment: { ...item.judgment, citations: await keep(item.judgment.citations) },
        exception,
      })
    }
    return { ...body, items }
  }
}
