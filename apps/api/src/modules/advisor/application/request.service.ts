import { Inject, Injectable } from '@nestjs/common'
import { authorizeAdmin, type Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { AuditRecorder } from '../../audit/index.js'
import { ProjectService, SystemService } from '../../taxonomy/index.js'
import { inputHash } from '../domain/input-hash.js'
import { kstDayStart, quotaExceeded, quotaResetAt } from '../domain/quota.js'
import { emptyRedactions, redact } from '../domain/redaction.js'
import { REQUIREMENT_MAX, REUSE_WINDOW_MS } from '../domain/request.js'
import { AdvisorStore } from '../infrastructure/advisor.store.js'
import { AgentRunner } from './agent-runner.js'
import { DraftCheck } from './draft-check.js'
import { type AttachmentUse, AttachmentsService } from './attachments.service.js'
import { ADVISOR_MODEL, type AdvisorModel, BACKGROUND_RUNNER, type BackgroundRunner } from './ports.js'
import { PROMPT_VERSION } from './prompts.js'

export interface AdviceInput {
  requirement?: string | undefined
  attachments?: AttachmentUse[] | undefined
  divisionCode?: string | null | undefined
  projectCode?: string | null | undefined
  systemId?: string | null | undefined
  areas?: ('AA' | 'TA' | 'DA')[] | undefined
}

const invalid = (field: string, message: string) =>
  new DomainError('validation', message, { errors: [{ field, message }] })

/** 권고 요청(FR-001·FR-004·FR-023·FR-029, research R11) */
@Injectable()
export class RequestService {
  constructor(
    @Inject(AdvisorStore) private readonly store: AdvisorStore,
    @Inject(ADVISOR_MODEL) private readonly model: AdvisorModel,
    @Inject(AgentRunner) private readonly runner: AgentRunner,
    @Inject(BACKGROUND_RUNNER) private readonly background: BackgroundRunner,
    @Inject(ProjectService) private readonly projects: ProjectService,
    @Inject(SystemService) private readonly systems: SystemService,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(AttachmentsService) private readonly attachments: AttachmentsService,
    @Inject(DraftCheck) private readonly drafts: DraftCheck,
  ) {}

  /** 기능 사용 가능 여부(설정·제공자 키) */
  async requireAvailable(): Promise<void> {
    const settings = await this.store.settings()
    if (!settings.enabled) throw new DomainError('ai-disabled', 'AI 기능이 꺼져 있음')
    if (!this.model.configured(settings.primaryProvider))
      throw new DomainError('ai-unavailable', '제공자 키 없음')
  }

  async createAdvice(
    actor: Subject,
    input: AdviceInput,
    options: { regenerateOf?: string } = {},
  ): Promise<{ id: string; reused: boolean }> {
    await this.requireAvailable()
    const raw = input.requirement?.trim() ?? ''
    const attachments = await this.attachments.checkUses(actor, input.attachments ?? [])
    if (!raw && attachments.length === 0) throw invalid('requirement', '요구사항을 넣거나 파일을 올려 주세요')
    if (raw.length > REQUIREMENT_MAX)
      throw invalid('requirement', `요구사항은 ${REQUIREMENT_MAX.toLocaleString()}자까지입니다`)
    const scope = await this.resolveScope(actor, input)
    const { text, redactions } = redact(raw)
    const now = new Date()
    const settings = await this.store.settings()
    const hash = inputHash({
      kind: 'advice',
      requirement: text,
      attachments: attachments.map((a) => ({ sha256: a.sha256, sendMode: a.sendMode })),
      divisionCode: scope.divisionCode,
      projectKey: scope.projectKey,
      systemId: scope.systemId,
      areas: input.areas ?? [],
      target: null,
    })
    if (!options.regenerateOf && attachments.length === 0) {
      const reused = await this.store.reusable(actor.userId, hash, new Date(now.getTime() - REUSE_WINDOW_MS))
      if (reused) return { id: reused, reused: true }
    }
    const used = await this.store.countSince(actor.userId, kstDayStart(now))
    if (quotaExceeded(used, settings.dailyLimit))
      throw new DomainError('ai-quota-exceeded', '하루 한도 초과', {
        data: { resetAt: quotaResetAt(now).toISOString(), dailyLimit: settings.dailyLimit },
      })
    const id = await this.store.create({
      kind: 'advice',
      requesterId: actor.userId,
      requirementText: text,
      redactions,
      divisionId: scope.divisionId,
      projectId: scope.projectId,
      systemId: scope.systemId,
      areas: input.areas ?? [],
      targetVersionId: null,
      inputHash: hash,
      regenerateOfId: options.regenerateOf ?? null,
      promptVersion: PROMPT_VERSION,
    })
    await this.attachments.link(id, attachments)
    await this.audit.record({
      action: 'advisor.requested',
      targetType: 'ai_request',
      targetId: id,
      after: {
        kind: 'advice',
        division: scope.divisionCode,
        project: scope.projectKey,
        systemId: scope.systemId,
        areas: input.areas ?? [],
        redactions,
        attachments: attachments.map((a) => ({
          name: a.fileName,
          size: a.sizeBytes,
          sha256: a.sha256,
          sendMode: a.sendMode,
        })),
        regenerateOf: options.regenerateOf ?? null,
      },
    })
    this.background.run(`advisor ${id}`, () => this.runner.run(id))
    return { id, reused: false }
  }

  /** 초안 점검 요청(US4, FR-014): 초안 편집 권한이 있어야 한다. 하루 한도에 포함 */
  async createDraftCheck(actor: Subject, target: string): Promise<{ id: string; reused: boolean }> {
    await this.requireAvailable()
    const draft = await this.drafts.target(actor, target)
    const now = new Date()
    const settings = await this.store.settings()
    const used = await this.store.countSince(actor.userId, kstDayStart(now))
    if (quotaExceeded(used, settings.dailyLimit))
      throw new DomainError('ai-quota-exceeded', '하루 한도 초과', {
        data: { resetAt: quotaResetAt(now).toISOString(), dailyLimit: settings.dailyLimit },
      })
    const id = await this.store.create({
      kind: 'draft_check',
      requesterId: actor.userId,
      requirementText: '',
      redactions: emptyRedactions(),
      divisionId: draft.divisionCodes[0] ? await this.store.divisionId(draft.divisionCodes[0]) : null,
      projectId: null,
      systemId: null,
      areas: [],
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
      targetId: id,
      after: { kind: 'draft_check', target },
    })
    this.background.run(`advisor ${id}`, () => this.runner.run(id))
    return { id, reused: false }
  }

  /** 지적 처리(FR-016): 무시·되돌림. 근거 추가는 출처 기록(US5)으로 applied */
  async resolveFinding(
    actor: Subject,
    id: string,
    seq: number,
    resolution: 'dismissed' | 'open',
  ): Promise<void> {
    const request = await this.store.get(id)
    if (!request || request.requesterId !== actor.userId || request.kind !== 'draft_check')
      throw new DomainError('not-found', '요청 없음')
    const updated = await this.store.resolveFinding(id, seq, resolution, actor.userId)
    if (!updated) throw new DomainError('not-found', '지적 없음')
  }

  /** 평가(FR-021): 요청자만, 고칠 수 있다 */
  async feedback(
    actor: Subject,
    id: string,
    input: { rating: 'helpful' | 'not_helpful'; comment?: string | undefined },
  ): Promise<void> {
    const request = await this.store.get(id)
    if (!request || request.requesterId !== actor.userId) throw new DomainError('not-found', '요청 없음')
    await this.store.feedback(id, input.rating, input.comment?.trim() || null)
  }

  /** 범위 확인(US1-1): awaiting_scope → researching */
  async confirmScope(
    actor: Subject,
    id: string,
    input: { divisionCode: string; projectCode?: string | null; systemId?: string | null },
  ): Promise<void> {
    const request = await this.store.get(id)
    if (!request || request.requesterId !== actor.userId) throw new DomainError('not-found', '요청 없음')
    if (request.status !== 'awaiting_scope') throw new DomainError('scope-required', '범위 확인 대기가 아님')
    await this.requireAvailable()
    const scope = await this.resolveScope(actor, { ...input, divisionCode: input.divisionCode })
    if (!scope.divisionId) throw invalid('divisionCode', '부문을 골라 주세요')
    await this.store.setScope(id, {
      divisionId: scope.divisionId,
      projectId: scope.projectId,
      systemId: scope.systemId,
    })
    if (!(await this.store.move(id, ['awaiting_scope'], 'researching')))
      throw new DomainError('scope-required', '범위 확인 대기가 아님')
    this.background.run(`advisor ${id}`, () => this.runner.run(id))
  }

  async cancel(actor: Subject, id: string): Promise<void> {
    const request = await this.store.get(id)
    if (!request || request.requesterId !== actor.userId) throw new DomainError('not-found', '요청 없음')
    if (!(await this.store.move(id, ['awaiting_scope'], 'canceled', { finishedAt: new Date() })))
      throw new DomainError('scope-required', '범위 확인 대기가 아님')
  }

  /** 다시 생성(FR-004): 같은 입력으로 새 요청. 한도에 포함 */
  async regenerate(actor: Subject, id: string): Promise<{ id: string; reused: boolean }> {
    const request = await this.store.get(id)
    if (!request || request.requesterId !== actor.userId || request.kind !== 'advice')
      throw new DomainError('not-found', '요청 없음')
    return this.createAdvice(
      actor,
      {
        requirement: request.requirementText,
        divisionCode: request.division?.code ?? null,
        projectCode: request.project ? `${request.project.division.code}/${request.project.code}` : null,
        systemId: request.systemId,
        areas: request.areas,
      },
      { regenerateOf: id },
    )
  }

  /** 열람(data-model §4): 요청자(지금도 그 부문을 읽을 수 있을 때) 또는 audit.read */
  canView(actor: Subject, request: { requesterId: string; division: { code: string } | null }): boolean {
    if (authorizeAdmin(actor, 'audit.read')) return true
    if (request.requesterId !== actor.userId || !actor.active) return false
    const readable = this.projects.readableDivisions(actor)
    return !request.division || readable === null || readable.includes(request.division.code)
  }

  private async resolveScope(
    actor: Subject,
    input: {
      divisionCode?: string | null | undefined
      projectCode?: string | null | undefined
      systemId?: string | null | undefined
    },
  ): Promise<{
    divisionCode: string | null
    divisionId: string | null
    projectKey: string | null
    projectId: string | null
    systemId: string | null
  }> {
    const readable = this.projects.readableDivisions(actor)
    let divisionCode = input.divisionCode ?? null
    let projectKey: string | null = null
    let projectId: string | null = null
    if (input.projectCode) {
      const [division, code] = input.projectCode.split('/')
      const project = division && code ? await this.projects.findByKey(actor, division, code) : null
      if (!project) throw invalid('projectCode', '없거나 볼 수 없는 프로젝트입니다')
      if (project.status !== 'active') throw invalid('projectCode', '종료된 프로젝트는 고를 수 없습니다')
      if (divisionCode && divisionCode !== project.division)
        throw invalid('projectCode', '프로젝트 부문이 고른 부문과 다릅니다')
      divisionCode = project.division
      projectKey = `${project.division}/${project.code}`
      projectId = project.id
    }
    if (divisionCode && readable !== null && !readable.includes(divisionCode))
      throw invalid('divisionCode', '볼 수 없는 부문입니다')
    const divisionId = divisionCode ? await this.store.divisionId(divisionCode) : null
    if (divisionCode && !divisionId) throw invalid('divisionCode', '없는 부문입니다')
    let systemId: string | null = null
    if (input.systemId) {
      const resolved = (await this.systems.resolve([input.systemId])).get(input.systemId)
      if (!resolved) throw invalid('systemId', '없는 시스템입니다')
      systemId = resolved.id
    }
    return { divisionCode, divisionId, projectKey, projectId, systemId }
  }
}
