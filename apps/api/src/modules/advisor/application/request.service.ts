import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea, Subject } from '../../../shared/authz/index.js'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import { isUniqueViolation } from '../../../shared/prisma/errors.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { ProjectService, SystemService } from '../../taxonomy/index.js'
import { adviceStage, type RequestStage, type Stage } from '../domain/advice.js'
import { inputHash } from '../domain/input-hash.js'
import { kstDayStart, quotaExceeded, quotaResetAt } from '../domain/quota.js'
import { emptyRedactions, redact } from '../domain/redaction.js'
import {
  type FeedbackRating,
  MAX_CURRENT_SYSTEMS,
  REQUIREMENT_MAX,
  REUSE_WINDOW_MS,
} from '../domain/request.js'
import { AdviceStore } from '../infrastructure/advice.store.js'
import { AiSettingsStore } from '../infrastructure/ai-settings.store.js'
import { DivisionDirectory } from '../infrastructure/division-directory.js'
import { RequestStore } from '../infrastructure/request.store.js'
import { AgentRunner } from './agent-runner.js'
import { RequestProgress } from './agent/request-progress.js'
import { DraftCheck } from './draft-check.js'
import { type AttachmentUse, AttachmentsService } from './attachments.service.js'
import {
  ADVISOR_MODEL,
  type AdvisorModel,
  BACKGROUND_RUNNER,
  type BackgroundRunner,
  assertAiAvailable,
} from './ports.js'
import { PROMPT_VERSION } from './prompts.js'
import { RequestAccess } from './request-access.js'
import { type DocumentUse, ProposalDocuments } from './proposal-documents.js'
import { PROPOSAL_PROMPT_VERSION } from './proposal-prompts.js'
import { ProposalStore } from '../infrastructure/proposal.store.js'
import { PROPOSAL_LIMITS } from '../domain/proposal.js'

export interface ScopeInput {
  divisionCode?: string | null | undefined
  projectCode?: string | null | undefined
  systemId?: string | null | undefined
}

export interface AdviceInput extends ScopeInput {
  requirement?: string | undefined
  attachments?: AttachmentUse[] | undefined
  areas?: ArchitectArea[] | undefined
  /** 047 사전영업/RFP(기본) */
  stage?: Stage | undefined
  /** 047 현행 시스템 */
  systemIds?: string[] | undefined
  /** 047 이어갈 사전영업 요청(같은 요청자, 완료) */
  basedOnId?: string | null | undefined
}

/** 054 제안 초안 입력 */
export interface ProposalInput {
  projectCode?: string | null | undefined
  projectDocuments?: DocumentUse[] | undefined
  strategyNote?: string | undefined
  basedOnId?: string | null | undefined
}

interface ResolvedScope {
  divisionCode: string | null
  divisionId: string | null
  projectKey: string | null
  projectId: string | null
  systemId: string | null
}

type CheckedAttachments = Awaited<ReturnType<AttachmentsService['checkUses']>>

const scopeRequired = () => new DomainError('scope-required', '범위 확인 대기가 아님')

/** 권고 요청(FR-001·FR-004·FR-023·FR-029, research R11) */
@Injectable()
export class RequestService {
  constructor(
    @Inject(RequestStore) private readonly store: RequestStore,
    @Inject(AdviceStore) private readonly results: AdviceStore,
    @Inject(AiSettingsStore) private readonly settings: AiSettingsStore,
    @Inject(DivisionDirectory) private readonly divisions: DivisionDirectory,
    @Inject(RequestAccess) private readonly access: RequestAccess,
    @Inject(ADVISOR_MODEL) private readonly model: AdvisorModel,
    @Inject(AgentRunner) private readonly runner: AgentRunner,
    @Inject(BACKGROUND_RUNNER) private readonly background: BackgroundRunner,
    @Inject(ProjectService) private readonly projects: ProjectService,
    @Inject(SystemService) private readonly systems: SystemService,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(AttachmentsService) private readonly attachments: AttachmentsService,
    @Inject(DraftCheck) private readonly drafts: DraftCheck,
    @Inject(Database) private readonly db: Database,
    @Inject(RequestProgress) private readonly progress: RequestProgress,
    @Inject(ProposalDocuments) private readonly proposalDocuments: ProposalDocuments,
    @Inject(ProposalStore) private readonly proposals: ProposalStore,
  ) {}

  async requireAvailable(): Promise<void> {
    assertAiAvailable(await this.settings.read(), this.model)
  }

  async createAdvice(
    actor: Subject,
    input: AdviceInput,
    options: { regenerateOf?: string } = {},
  ): Promise<{ id: string; reused: boolean }> {
    await this.requireAvailable()
    const raw = input.requirement?.trim() ?? ''
    const attachments = await this.attachments.checkUses(actor, input.attachments ?? [])
    checkRequirement(raw, attachments.length)
    const scope = await this.resolveScope(actor, input)
    const { text, redactions } = redact(raw)
    const areas = input.areas ?? []
    const stage = input.stage ?? 'rfp'
    const systemIds = await this.resolveCurrentSystems(actor, input.systemIds ?? [])
    const basedOnId = input.basedOnId ? await this.resolveBasedOn(actor, input.basedOnId, stage) : null
    const now = new Date()
    const hash = inputHash({
      kind: 'advice',
      requirement: text,
      attachments: attachments.map((a) => ({ sha256: a.sha256, sendMode: a.sendMode })),
      divisionCode: scope.divisionCode,
      projectKey: scope.projectKey,
      systemId: scope.systemId,
      areas,
      target: null,
      stage,
      systemIds,
      basedOnId,
    })
    if (!options.regenerateOf && attachments.length === 0) {
      const reused = await this.store.reusable(actor.userId, hash, new Date(now.getTime() - REUSE_WINDOW_MS))
      if (reused) return { id: reused, reused: true }
    }
    // 같은 입력이 아직 진행 중이면(두 번 누름·재시도) 새로 만들지 않고 그 요청을 돌려준다
    if (!options.regenerateOf) {
      await this.progress.expireAbandoned({ requesterId: actor.userId, inputHash: hash }, now)
      const running = await this.store.running(actor.userId, hash)
      if (running) return { id: running, reused: true }
    }
    await this.requireQuota(actor, now)
    let id: string
    try {
      // 요청·첨부 연결·감사를 한 트랜잭션에: 중간에 실패하면 첨부 없는 반쪽 요청이 남아 한도만 쓴다
      id = await this.db.transaction(async () => {
        const created = await this.store.create({
          kind: 'advice',
          requesterId: actor.userId,
          requirementText: text,
          redactions,
          divisionId: scope.divisionId,
          projectId: scope.projectId,
          systemId: scope.systemId,
          areas,
          stage,
          basedOnId,
          systemIds,
          targetVersionId: null,
          inputHash: hash,
          regenerateOfId: options.regenerateOf ?? null,
          promptVersion: PROMPT_VERSION,
        })
        await this.attachments.link(created, attachments)
        await this.audit.record({
          action: 'advisor.requested',
          targetType: 'ai_request',
          targetId: created,
          after: {
            kind: 'advice',
            division: scope.divisionCode,
            project: scope.projectKey,
            systemId: scope.systemId,
            areas,
            stage,
            systemIds,
            basedOnId,
            redactions,
            attachments: attachmentAudit(attachments),
            regenerateOf: options.regenerateOf ?? null,
          },
        })
        return created
      })
    } catch (error) {
      // 확인과 생성 사이에 같은 입력이 먼저 들어왔다: 그 요청을 돌려준다
      const running = isUniqueViolation(error) ? await this.store.running(actor.userId, hash) : null
      if (running) return { id: running, reused: true }
      throw error
    }
    this.start(id)
    return { id, reused: false }
  }

  /**
   * 054 제안 초안 요청: 프로젝트 필수, 그 프로젝트의 RFP 문서 1~3개, 전략 메모. 하루 한도에 포함.
   * 만들 수 있는 사람은 프로젝트 문서 관리자(관리자·부문 아키텍트·리드·PM)와 그 부문 영업
   */
  async createProposal(actor: Subject, input: ProposalInput): Promise<{ id: string; reused: boolean }> {
    await this.requireAvailable()
    if (!input.projectCode) throw invalidField('projectCode', '제안 초안은 프로젝트를 골라야 합니다')
    const scope = await this.resolveScope(actor, { projectCode: input.projectCode })
    if (!scope.projectId || !scope.divisionId)
      throw invalidField('projectCode', '없거나 볼 수 없는 프로젝트입니다')
    const { projectId, divisionId } = scope
    if (!(await this.access.canWriteProposal(actor, projectId)))
      throw new DomainError('forbidden', '이 프로젝트의 제안 초안을 만들 권한 없음')
    const documents = await this.proposalDocuments.check(projectId, input.projectDocuments ?? [])
    const note = input.strategyNote?.trim() ?? ''
    if (note.length > PROPOSAL_LIMITS.strategyNote)
      throw invalidField(
        'strategyNote',
        `전략 메모는 ${PROPOSAL_LIMITS.strategyNote.toLocaleString()}자까지입니다`,
      )
    const { text, redactions } = redact(note)
    const basedOnId = input.basedOnId ? await this.resolveBasedOn(actor, input.basedOnId, 'proposal') : null
    const now = new Date()
    const hash = inputHash({
      kind: 'proposal',
      requirement: text,
      attachments: documents.map((d) => ({
        sha256: `${d.documentId}:${d.revision}:${d.sha256}`,
        sendMode: d.sendMode,
      })),
      divisionCode: scope.divisionCode,
      projectKey: scope.projectKey,
      systemId: null,
      areas: [],
      target: PROPOSAL_PROMPT_VERSION,
      stage: 'proposal',
      basedOnId,
    })
    await this.progress.expireAbandoned({ requesterId: actor.userId, inputHash: hash }, now)
    const running = await this.store.running(actor.userId, hash)
    if (running) return { id: running, reused: true }
    await this.requireQuota(actor, now)
    let id: string
    try {
      id = await this.db.transaction(async () => {
        const created = await this.store.create({
          kind: 'proposal',
          requesterId: actor.userId,
          requirementText: text,
          redactions,
          divisionId,
          projectId,
          systemId: null,
          areas: [],
          stage: 'proposal',
          basedOnId,
          systemIds: [],
          targetVersionId: null,
          inputHash: hash,
          regenerateOfId: null,
          promptVersion: PROPOSAL_PROMPT_VERSION,
        })
        await this.proposals.create(created, text, documents)
        await this.audit.record({
          action: 'advisor.requested',
          targetType: 'ai_request',
          targetId: created,
          after: {
            kind: 'proposal',
            division: scope.divisionCode,
            project: scope.projectKey,
            basedOnId,
            redactions,
            documents: documents.map((d) => ({
              id: d.documentId,
              revision: d.revision,
              sendMode: d.sendMode,
            })),
          },
        })
        for (const d of documents)
          await this.audit.record({
            action: 'project_document.sent_to_ai',
            targetType: 'project_document',
            targetId: d.documentId,
            after: {
              requestId: created,
              revision: d.revision,
              sendMode: d.sendMode,
              confirmedUnmasked: d.confirmedUnmasked,
            },
          })
        return created
      })
    } catch (error) {
      const again = isUniqueViolation(error) ? await this.store.running(actor.userId, hash) : null
      if (again) return { id: again, reused: true }
      throw error
    }
    this.start(id)
    return { id, reused: false }
  }

  /** 초안 점검 요청(US4, FR-014): 초안 편집 권한이 있어야 한다. 하루 한도에 포함 */
  async createDraftCheck(actor: Subject, target: string): Promise<{ id: string; reused: boolean }> {
    await this.requireAvailable()
    const draft = await this.drafts.target(actor, target)
    const now = new Date()
    await this.requireQuota(actor, now)
    const firstDivision = draft.divisionCodes[0]
    const divisionId = firstDivision ? await this.divisions.idOf(firstDivision) : null
    const id = await this.db.transaction(async () => {
      const created = await this.store.create({
        kind: 'draft_check',
        requesterId: actor.userId,
        requirementText: '',
        redactions: emptyRedactions(),
        divisionId,
        projectId: null,
        systemId: null,
        areas: [],
        stage: 'rfp',
        basedOnId: null,
        systemIds: [],
        targetVersionId: draft.versionId,
        inputHash: inputHash({
          kind: 'draft_check',
          requirement: '',
          attachments: [],
          divisionCode: null,
          projectKey: null,
          systemId: null,
          areas: [],
          target: `${target}@${now.getTime()}`,
        }),
        regenerateOfId: null,
        promptVersion: PROMPT_VERSION,
      })
      await this.audit.record({
        action: 'advisor.requested',
        targetType: 'ai_request',
        targetId: created,
        after: { kind: 'draft_check', target },
      })
      return created
    })
    this.start(id)
    return { id, reused: false }
  }

  /** 지적 처리(FR-016): 무시·되돌림. 근거 추가는 출처 기록(US5)으로 applied */
  async resolveFinding(
    actor: Subject,
    id: string,
    seq: number,
    resolution: 'dismissed' | 'open',
  ): Promise<void> {
    await this.access.owned(actor, id, 'draft_check')
    const updated = await this.results.resolveFinding(id, seq, resolution, actor.userId)
    if (!updated) throw new DomainError('not-found', '지적 없음')
  }

  /** 평가(FR-021): 요청자만, 고칠 수 있다 */
  async feedback(
    actor: Subject,
    id: string,
    input: { rating: FeedbackRating; comment?: string | undefined },
  ): Promise<void> {
    await this.access.owned(actor, id)
    await this.store.feedback(id, input.rating, input.comment?.trim() || null)
  }

  /** 범위 확인(US1-1): awaiting_scope → researching */
  async confirmScope(
    actor: Subject,
    id: string,
    input: { divisionCode: string; projectCode?: string | null; systemId?: string | null },
  ): Promise<void> {
    const request = await this.access.owned(actor, id)
    if (request.status !== 'awaiting_scope') throw scopeRequired()
    await this.requireAvailable()
    const scope = await this.resolveScope(actor, input)
    if (!scope.divisionId) throw invalidField('divisionCode', '부문을 골라 주세요')
    const { divisionId } = scope
    await this.db.transaction(async () => {
      // 범위와 전이는 한 갱신 — 동시에 취소가 이기면 범위도 쓰지 않는다
      const moved = await this.store.move(id, 'researching', {
        divisionId,
        projectId: scope.projectId,
        systemId: scope.systemId,
      })
      if (!moved) throw scopeRequired()
      await this.audit.record({
        action: 'advisor.scope_confirmed',
        targetType: 'ai_request',
        targetId: id,
        before: { proposedScope: request.proposedScope },
        after: { division: scope.divisionCode, project: scope.projectKey, systemId: scope.systemId },
      })
    })
    this.start(id)
  }

  async cancel(actor: Subject, id: string): Promise<void> {
    const request = await this.access.owned(actor, id)
    await this.db.transaction(async () => {
      if (!(await this.store.move(id, 'canceled'))) throw scopeRequired()
      await this.audit.record({
        action: 'advisor.canceled',
        targetType: 'ai_request',
        targetId: id,
        before: { status: request.status },
      })
    })
  }

  /** 다시 생성(FR-004): 같은 입력으로 새 요청. 한도에 포함 */
  async regenerate(actor: Subject, id: string): Promise<{ id: string; reused: boolean }> {
    const request = await this.access.owned(actor, id, 'advice')
    return this.createAdvice(
      actor,
      {
        requirement: request.requirementText,
        divisionCode: request.division?.code ?? null,
        projectCode: request.project ? `${request.project.division.code}/${request.project.code}` : null,
        systemId: request.systemId,
        areas: request.areas,
        stage: adviceStage(request.stage),
        systemIds: request.systems.map((s) => s.id),
        basedOnId: request.basedOnId,
      },
      { regenerateOf: id },
    )
  }

  private start(id: string): void {
    this.background.run(`advisor ${id}`, () => this.runner.run(id))
  }

  private async requireQuota(actor: Subject, now: Date): Promise<void> {
    const [settings, used] = await Promise.all([
      this.settings.read(),
      this.store.countSince(actor.userId, kstDayStart(now)),
    ])
    if (quotaExceeded(used, settings.dailyLimit))
      throw new DomainError('ai-quota-exceeded', '하루 한도 초과', {
        data: { resetsAt: quotaResetAt(now).toISOString(), dailyLimit: settings.dailyLimit },
      })
  }

  private async resolveScope(actor: Subject, input: ScopeInput): Promise<ResolvedScope> {
    const project = input.projectCode
      ? await this.resolveProject(actor, input.projectCode, input.divisionCode)
      : null
    const divisionCode = project?.division ?? input.divisionCode ?? null
    const readable = this.projects.readableDivisions(actor)
    if (divisionCode && readable !== null && !readable.includes(divisionCode))
      throw invalidField('divisionCode', '볼 수 없는 부문입니다')
    const divisionId = divisionCode ? await this.divisions.idOf(divisionCode) : null
    if (divisionCode && !divisionId) throw invalidField('divisionCode', '없는 부문입니다')
    return {
      divisionCode,
      divisionId,
      projectKey: project ? `${project.division}/${project.code}` : null,
      projectId: project?.id ?? null,
      systemId: input.systemId ? await this.resolveSystem(input.systemId) : null,
    }
  }

  private async resolveProject(actor: Subject, key: string, divisionCode: string | null | undefined) {
    const [division, code] = key.split('/')
    const project = division && code ? await this.projects.findByKey(actor, division, code) : null
    if (!project) throw invalidField('projectCode', '없거나 볼 수 없는 프로젝트입니다')
    if (project.status !== 'active') throw invalidField('projectCode', '종료된 프로젝트는 고를 수 없습니다')
    if (divisionCode && divisionCode !== project.division)
      throw invalidField('projectCode', '프로젝트 부문이 고른 부문과 다릅니다')
    return project
  }

  /** 현행 시스템: 합쳐진 시스템은 남은 쪽으로, 볼 수 없는 부문·쓰지 않는 시스템은 거절, 중복은 한 번만 */
  private async resolveCurrentSystems(actor: Subject, ids: readonly string[]): Promise<string[]> {
    if (ids.length === 0) return []
    const resolved = await this.systems.resolve(ids)
    const out = [...new Set(ids.map((id) => resolved.get(id)?.id ?? null))]
    if (out.includes(null) || ids.some((id) => resolved.get(id)?.active === false))
      throw invalidField('systemIds', '없거나 쓰지 않는 시스템입니다')
    const kept = out.filter((id): id is string => id !== null)
    if (kept.length > MAX_CURRENT_SYSTEMS)
      throw invalidField('systemIds', `현행 시스템은 ${MAX_CURRENT_SYSTEMS}개까지입니다`)
    const readable = this.projects.readableDivisions(actor)
    if (readable !== null) {
      const rows = await this.db.client.system.findMany({
        where: { id: { in: kept } },
        select: { division: { select: { code: true } } },
      })
      if (rows.some((r) => !readable.includes(r.division.code)))
        throw invalidField('systemIds', '없거나 쓰지 않는 시스템입니다')
    }
    return kept
  }

  /** 이어가기: 내 완료된 사전영업 권고만. 사전영업에서 사전영업으로는 잇지 않는다 */
  private async resolveBasedOn(actor: Subject, id: string, stage: RequestStage): Promise<string> {
    if (stage === 'presales')
      throw invalidField('basedOnId', 'RFP·제안 초안 단계에서만 사전영업을 이어갈 수 있습니다')
    const based = await this.store.get(id)
    if (!based || based.requesterId !== actor.userId || based.kind !== 'advice')
      throw invalidField('basedOnId', '이어갈 수 있는 사전영업 권고가 아닙니다')
    if (based.stage !== 'presales' || based.status !== 'completed')
      throw invalidField('basedOnId', '완료된 사전영업 권고만 이어갈 수 있습니다')
    return based.id
  }

  private async resolveSystem(systemId: string): Promise<string> {
    const resolved = (await this.systems.resolve([systemId])).get(systemId)
    if (!resolved) throw invalidField('systemId', '없는 시스템입니다')
    return resolved.id
  }
}

function checkRequirement(requirement: string, attachmentCount: number): void {
  if (!requirement && attachmentCount === 0)
    throw invalidField('requirement', '요구사항을 넣거나 파일을 올려 주세요')
  if (requirement.length > REQUIREMENT_MAX)
    throw invalidField('requirement', `요구사항은 ${REQUIREMENT_MAX.toLocaleString()}자까지입니다`)
}

const attachmentAudit = (attachments: CheckedAttachments) =>
  attachments.map((a) => ({ name: a.fileName, size: a.sizeBytes, sha256: a.sha256, sendMode: a.sendMode }))
