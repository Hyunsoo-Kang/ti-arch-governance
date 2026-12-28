import { Inject, Injectable, Logger } from '@nestjs/common'
import { OUTLINE_LIMITS } from '@tig/rules'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import { lockOf } from '../../../shared/http/if-match.js'
import { uuid7 } from '../../../shared/ids/uuid7.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import {
  type ProjectPrinciple,
  type ProjectPrincipleText,
  ProjectPrinciplesQuery,
} from '../../principles/index.js'
import { ProjectService, type ProjectView } from '../../taxonomy/index.js'
import {
  checkOutlineRows,
  cleanOutlineDraft,
  OUTLINE_DRAFT_DAILY_LIMIT,
  type OutlineDraftBody,
  type OutlineRow,
  outlineSubmission,
} from '../domain/project-outline.js'
import { type OutlineContentView, outlineContentView } from '../domain/outline-content.js'
import { kstDayStart, quotaExceeded, quotaResetAt } from '../domain/quota.js'
import { redact } from '../domain/redaction.js'
import { AiSettingsStore } from '../infrastructure/ai-settings.store.js'
import { outlineWorkbook } from '../infrastructure/outline-workbook.js'
import { OutlineContentStore } from '../infrastructure/outline-content.store.js'
import { ProjectOutlineStore } from '../infrastructure/project-outline.store.js'
import { readSubmission } from './agent/read-submission.js'
import { OUTLINE_INSTRUCTIONS, OUTLINE_PROMPT_VERSION, OUTLINE_SUBMIT } from './outline-prompts.js'
import {
  ADVISOR_MODEL,
  type AdvisorModel,
  type AgentPart,
  type AgentTool,
  assertAiAvailable,
  BACKGROUND_RUNNER,
  type BackgroundRunner,
  ModelFailure,
  modelChoices,
} from './ports.js'
import { type DocumentUse, ProposalDocuments } from './proposal-documents.js'
import { RequestAccess } from './request-access.js'
import { submitTool } from './tools/tool-kit.js'
import { TransferPolicy } from './transfer-policy.js'

/** 함수 최대 300초 안에서 끝나게 */
const TIMEOUT_MS = 240_000
const AUDIT_DRAFT = 'project_outline.draft_requested'

export interface OutlineDraftView {
  id: string
  status: 'running' | 'ready' | 'failed'
  rows: OutlineRow[]
  notes: string[]
  tocFound: boolean
  documentTitle: string | null
  startedAt: string
}

export interface OutlineView {
  canEdit: boolean
  etag: string
  rows: OutlineRow[]
  updatedAt: string | null
  updatedBy: string | null
  principles: ProjectPrinciple[]
  contents: OutlineContentView[]
  draft: OutlineDraftView | null
}

const etagOf = (version: number) => `"${version}"`
const projectKeyOf = (p: ProjectView) => `${p.division}/${p.code}`

/** 모델에 줄 원칙 목록 */
export function outlinePrinciplesText(principles: readonly ProjectPrincipleText[]): string {
  const lines = principles.map((p) =>
    [
      `- ${p.code} | ${p.name}`,
      p.statement ? `  서술: ${p.statement}` : '',
      p.goal ? `  대응 목표: ${p.goal}` : '',
      p.strategies.length > 0 ? `  대응 방향: ${p.strategies.join(' / ')}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
  )
  return ['<principles>', ...lines, '</principles>'].join('\n')
}

/**
 * 072 프로젝트 제안서 목차: 원칙을 제안서 장·절에 배치하고 조견표로 내보낸다. 프로젝트마다 하나.
 * AI는 초안만 따로 만들고, 사람이 적용해야 저장된 목차가 바뀐다.
 * 보기는 프로젝트를 볼 수 있는 사람, 고치기는 제안 초안(054)을 쓸 수 있는 사람
 */
@Injectable()
export class ProjectOutlines {
  private readonly logger = new Logger('project-outline')

  constructor(
    @Inject(ProjectService) private readonly projects: ProjectService,
    @Inject(RequestAccess) private readonly access: RequestAccess,
    @Inject(ProjectPrinciplesQuery) private readonly principles: ProjectPrinciplesQuery,
    @Inject(ProjectOutlineStore) private readonly store: ProjectOutlineStore,
    @Inject(OutlineContentStore) private readonly contents: OutlineContentStore,
    @Inject(ProposalDocuments) private readonly documents: ProposalDocuments,
    @Inject(AiSettingsStore) private readonly settings: AiSettingsStore,
    @Inject(TransferPolicy) private readonly transfer: TransferPolicy,
    @Inject(ADVISOR_MODEL) private readonly model: AdvisorModel,
    @Inject(BACKGROUND_RUNNER) private readonly runner: BackgroundRunner,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  async view(actor: Subject, projectId: string): Promise<OutlineView> {
    const project = await this.projects.get(actor, projectId)
    const [canEdit, saved, draft, principles, contents] = await Promise.all([
      this.access.canWriteProposal(actor, projectId),
      this.store.outline(projectId),
      this.store.draft(projectId),
      this.principles.execute(actor, projectKeyOf(project)),
      this.contents.list(projectId),
    ])
    const editor = saved
      ? await this.db.client.user.findUnique({ where: { id: saved.updatedBy }, select: { name: true } })
      : null
    return {
      canEdit,
      etag: etagOf(saved?.version ?? 0),
      rows: saved?.rows ?? [],
      updatedAt: saved?.updatedAt.toISOString() ?? null,
      updatedBy: editor?.name ?? null,
      principles,
      contents: contents.map(outlineContentView),
      // 적용 전 초안은 고칠 수 있는 사람만 본다
      draft:
        draft && canEdit
          ? {
              id: draft.runId,
              status: draft.status,
              rows: draft.body?.rows ?? [],
              notes: draft.body?.notes ?? [],
              tocFound: draft.body?.tocFound ?? false,
              documentTitle: draft.documentTitle,
              startedAt: draft.createdAt.toISOString(),
            }
          : null,
    }
  }

  /** 목차를 통째로 저장한다. draftId를 주면 그 초안을 적용한 것으로 보고 지운다 */
  async save(
    actor: Subject,
    projectId: string,
    ifMatch: string | undefined,
    input: { rows: OutlineRow[]; draftId?: string },
  ): Promise<{ etag: string }> {
    const project = await this.writable(actor, projectId)
    const version = lockOf(ifMatch)
    const [saved, draft, principles] = await Promise.all([
      this.store.outline(projectId),
      this.store.draft(projectId),
      this.principles.execute(actor, projectKeyOf(project)),
    ])
    const applied = input.draftId && draft?.runId === input.draftId ? draft : null
    // 이미 들어 있던 원칙은 고치는 사람이 볼 수 없어도 그대로 둘 수 있다
    const allowed = new Set([
      ...principles.map((p) => p.code),
      ...(saved?.rows ?? []).flatMap((r) => r.principles),
      ...(applied?.body?.rows ?? []).flatMap((r) => r.principles),
    ])
    const rows = checkOutlineRows(input.rows, allowed)
    await this.db.transaction(async () => {
      if (!(await this.store.save(projectId, version, rows, actor.userId)))
        throw new DomainError('conflict', '다른 사람이 먼저 목차를 고쳤습니다')
      await this.contents.prune(
        projectId,
        rows.map((r) => r.id),
      )
      if (applied) await this.store.removeDraft(projectId, applied.runId)
      await this.audit.record({
        action: 'project_outline.saved',
        targetType: 'project',
        targetId: projectId,
        before: { version, rows: saved?.rows.length ?? 0 },
        after: {
          version: version + 1,
          rows: rows.length,
          principles: new Set(rows.flatMap((r) => r.principles)).size,
          appliedDraft: applied?.runId ?? null,
        },
      })
    })
    return { etag: etagOf(version + 1) }
  }

  /** AI 초안을 백그라운드로 시작한다 */
  async startDraft(
    actor: Subject,
    projectId: string,
    input: { document?: DocumentUse; instruction?: string },
  ): Promise<{ id: string }> {
    const project = await this.writable(actor, projectId)
    const settings = await this.settings.read()
    assertAiAvailable(settings, this.model)
    if ((await this.transfer.load()).blocked([project.division]))
      throw new DomainError('ai-disabled', '이 부문은 AI 외부 전송이 꺼져 있음')
    const instruction = input.instruction?.trim() ?? ''
    if (instruction.length > OUTLINE_LIMITS.instruction)
      throw invalidField('instruction', `지시는 ${OUTLINE_LIMITS.instruction}자까지입니다`)
    const document = input.document ? (await this.documents.check(projectId, [input.document]))[0] : undefined
    const principles = await this.principles.withText(actor, projectKeyOf(project))
    if (principles.length === 0 && !document)
      throw invalidField('document', '이 프로젝트에 붙은 원칙이 없습니다. RFP 문서를 골라 주세요')
    await this.requireQuota(actor)

    const runId = uuid7()
    const masked = redact(
      [
        outlinePrinciplesText(principles),
        ...(instruction ? [`<instruction>\n${instruction}\n</instruction>`] : []),
      ].join('\n\n'),
    )
    await this.db.transaction(async () => {
      const started = await this.store.startDraft({
        projectId,
        runId,
        documentTitle: document?.title ?? null,
        createdBy: actor.userId,
      })
      if (!started) throw new DomainError('conflict', '이미 목차 초안을 쓰는 중입니다')
      await this.audit.record({
        action: AUDIT_DRAFT,
        targetType: 'project',
        targetId: projectId,
        after: {
          runId,
          promptVersion: OUTLINE_PROMPT_VERSION,
          principles: principles.length,
          redactions: masked.redactions,
        },
      })
      if (document)
        await this.audit.record({
          action: 'project_document.sent_to_ai',
          targetType: 'project_document',
          targetId: document.documentId,
          after: {
            requestId: runId,
            revision: document.revision,
            sendMode: document.sendMode,
            confirmedUnmasked: document.confirmedUnmasked,
          },
        })
    })
    const known = new Set(principles.map((p) => p.code))
    this.runner.run(`제안서 목차 ${runId}`, async () => {
      let body: OutlineDraftBody | null = null
      try {
        body = await this.write(projectId, runId, masked.text, input.document, known)
      } catch (error) {
        this.logger.warn(`${runId} 제안서 목차 초안 실패: ${ModelFailure.of(error).message}`)
      }
      await this.store.finishDraft(runId, body)
    })
    return { id: runId }
  }

  async discardDraft(actor: Subject, projectId: string, draftId: string): Promise<void> {
    await this.writable(actor, projectId)
    await this.store.removeDraft(projectId, draftId)
  }

  /** 저장된 목차의 조견표(엑셀) */
  async export(actor: Subject, projectId: string): Promise<{ fileName: string; body: Uint8Array }> {
    const project = await this.projects.get(actor, projectId)
    const saved = await this.store.outline(projectId)
    if (!saved || saved.rows.length === 0) throw new DomainError('conflict', '저장된 목차가 없습니다')
    const [principles, contents] = await Promise.all([
      this.principles.execute(actor, projectKeyOf(project)),
      this.contents.list(projectId),
    ])
    const body = await outlineWorkbook(saved.rows, principles, contents)
    await this.audit.record({
      action: 'project_outline.exported',
      targetType: 'project',
      targetId: projectId,
      after: { version: saved.version, rows: saved.rows.length, principles: principles.length },
    })
    return { fileName: `${project.code}_제안서_조견표.xlsx`, body }
  }

  private async write(
    projectId: string,
    runId: string,
    text: string,
    document: DocumentUse | undefined,
    known: ReadonlySet<string>,
  ): Promise<OutlineDraftBody> {
    const settings = await this.settings.read()
    const parts: AgentPart[] = [
      ...(document ? (await this.documents.readOne(projectId, document)).parts : []),
      { type: 'text', text },
    ]
    const result = await this.model.run({
      instructions: OUTLINE_INSTRUCTIONS,
      parts,
      tools: [submitTool(OUTLINE_SUBMIT, '제안서 목차를 낸다(한 번)', outlineSubmission) as AgentTool],
      submitTool: OUTLINE_SUBMIT,
      maxToolCalls: 1,
      timeoutMs: TIMEOUT_MS,
      ...modelChoices(settings, this.model),
    })
    const draft = cleanOutlineDraft(
      readSubmission(outlineSubmission, result.submitted, {
        logger: this.logger,
        requestId: runId,
        what: '제안서 목차',
        fallbackUsed: result.fallbackUsed,
      }),
      known,
      Boolean(document),
      `${runId.slice(-12)}-`,
    )
    if (draft.rows.length === 0) throw new ModelFailure('invalid_output', '목차를 내지 않음')
    return draft
  }

  private async writable(actor: Subject, projectId: string): Promise<ProjectView> {
    const project = await this.projects.get(actor, projectId)
    if (!(await this.access.canWriteProposal(actor, projectId)))
      throw new DomainError('forbidden', '이 프로젝트의 제안서 목차를 고칠 권한 없음')
    return project
  }

  private async requireQuota(actor: Subject): Promise<void> {
    const now = new Date()
    const used = await this.db.client.auditEntry.count({
      where: { action: AUDIT_DRAFT, actorId: actor.userId, occurredAt: { gte: kstDayStart(now) } },
    })
    if (quotaExceeded(used, OUTLINE_DRAFT_DAILY_LIMIT))
      throw new DomainError('ai-quota-exceeded', '하루 목차 초안 한도 초과', {
        data: { resetsAt: quotaResetAt(now).toISOString(), dailyLimit: OUTLINE_DRAFT_DAILY_LIMIT },
      })
  }
}
