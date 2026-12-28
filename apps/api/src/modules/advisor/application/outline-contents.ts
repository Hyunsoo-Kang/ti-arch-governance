import { Inject, Injectable, Logger } from '@nestjs/common'
import { OUTLINE_LIMITS, outlineNumbers } from '@tig/rules'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import { lockOf } from '../../../shared/http/if-match.js'
import { uuid7 } from '../../../shared/ids/uuid7.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { ProjectPrinciplesQuery, type ProjectPrincipleText } from '../../principles/index.js'
import { ProjectService, type ProjectView } from '../../taxonomy/index.js'
import {
  batches,
  cleanContents,
  contentBody,
  contentSubmission,
  OUTLINE_CONTENT_DAILY_LIMIT,
  type OutlineContentView,
  outlineContentView,
  type OutlinePage,
} from '../domain/outline-content.js'
import type { OutlineRow } from '../domain/project-outline.js'
import { kstDayStart, quotaExceeded, quotaResetAt } from '../domain/quota.js'
import { redact } from '../domain/redaction.js'
import { AiSettingsStore } from '../infrastructure/ai-settings.store.js'
import { OutlineContentStore } from '../infrastructure/outline-content.store.js'
import { ProjectOutlineStore } from '../infrastructure/project-outline.store.js'
import { readSubmission } from './agent/read-submission.js'
import { CONTENT_INSTRUCTIONS, CONTENT_PROMPT_VERSION, CONTENT_SUBMIT } from './outline-content-prompts.js'
import {
  ADVISOR_MODEL,
  type AdvisorModel,
  type AgentTool,
  assertAiAvailable,
  BACKGROUND_RUNNER,
  type BackgroundRunner,
  ModelFailure,
  modelChoices,
} from './ports.js'
import { RequestAccess } from './request-access.js'
import { submitTool } from './tools/tool-kit.js'
import { TransferPolicy } from './transfer-policy.js'

/** 함수 최대 300초 안에서 모든 묶음이 끝나게 */
const TOTAL_MS = 270_000
const BATCH_ROWS = 4
const PARALLEL = 4
/** 남은 시간이 이보다 짧으면 새 묶음을 시작하지 않는다 */
const MIN_BATCH_MS = 30_000
const AUDIT_REQUESTED = 'project_outline.content_requested'

interface Job {
  projectId: string
  runId: string
  userId: string
  outline: string
  instruction: string
  numbered: Map<string, { row: OutlineRow; number: string }>
  principles: Map<string, ProjectPrincipleText>
}

const list = (label: string, items: string[]) =>
  items.length > 0 ? [`    ${label}:`, ...items.map((i) => `    - ${i}`)] : []

function principleText(p: ProjectPrincipleText): string {
  return [
    `  [원칙] ${p.name}`,
    p.statement ? `    요구: ${p.statement}` : '',
    p.goal ? `    대응 목표: ${p.goal}` : '',
    ...list('대응 방향', p.detail.strategies),
    ...list('과제', p.detail.tasks),
    ...list('위험과 대응', p.detail.risks),
  ]
    .filter(Boolean)
    .join('\n')
}

/**
 * 072 목차 항목마다의 제안서 내용: 캐치프레이즈와 장표. AI는 몇 항목씩 묶어 나란히 쓰고, 끝난 묶음부터 보인다.
 * 다시 쓰면 앞 내용을 한 번 되돌릴 수 있게 남긴다. 권한은 목차와 같다
 */
@Injectable()
export class OutlineContents {
  private readonly logger = new Logger('project-outline')

  constructor(
    @Inject(ProjectService) private readonly projects: ProjectService,
    @Inject(RequestAccess) private readonly access: RequestAccess,
    @Inject(ProjectPrinciplesQuery) private readonly principles: ProjectPrinciplesQuery,
    @Inject(ProjectOutlineStore) private readonly outlines: ProjectOutlineStore,
    @Inject(OutlineContentStore) private readonly store: OutlineContentStore,
    @Inject(AiSettingsStore) private readonly settings: AiSettingsStore,
    @Inject(TransferPolicy) private readonly transfer: TransferPolicy,
    @Inject(ADVISOR_MODEL) private readonly model: AdvisorModel,
    @Inject(BACKGROUND_RUNNER) private readonly runner: BackgroundRunner,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  async save(
    actor: Subject,
    projectId: string,
    rowId: string,
    ifMatch: string | undefined,
    input: { catchphrase: string; pages: OutlinePage[] },
  ): Promise<OutlineContentView> {
    await this.writable(actor, projectId)
    const version = lockOf(ifMatch)
    await this.requireRow(projectId, rowId)
    const body = contentBody(input)
    await this.db.transaction(async () => {
      if (!(await this.store.save({ projectId, rowId }, version, body, actor.userId)))
        throw new DomainError('conflict', '다른 사람이나 AI가 먼저 내용을 고쳤습니다')
      await this.record(projectId, 'project_outline.content_saved', { rowId, pages: body.pages.length })
    })
    return this.one(projectId, rowId)
  }

  async undo(actor: Subject, projectId: string, rowId: string): Promise<OutlineContentView> {
    await this.writable(actor, projectId)
    await this.requireRow(projectId, rowId)
    await this.db.transaction(async () => {
      if (!(await this.store.swap(projectId, rowId, actor.userId)))
        throw new DomainError('conflict', '되돌릴 내용이 없습니다')
      await this.record(projectId, 'project_outline.content_saved', { rowId, undo: true })
    })
    return this.one(projectId, rowId)
  }

  async start(
    actor: Subject,
    projectId: string,
    input: { rowIds: string[]; instruction?: string },
  ): Promise<{ rowIds: string[] }> {
    const project = await this.writable(actor, projectId)
    const settings = await this.settings.read()
    assertAiAvailable(settings, this.model)
    if ((await this.transfer.load()).blocked([project.division]))
      throw new DomainError('ai-disabled', '이 부문은 AI 외부 전송이 꺼져 있음')
    const instruction = input.instruction?.trim() ?? ''
    if (instruction.length > OUTLINE_LIMITS.instruction)
      throw invalidField('instruction', `지시는 ${OUTLINE_LIMITS.instruction}자까지입니다`)
    const rows = (await this.outlines.outline(projectId))?.rows ?? []
    const wanted = new Set(input.rowIds)
    const targets = rows.filter((r) => wanted.has(r.id))
    if (targets.length !== wanted.size) throw invalidField('rowIds', '저장된 목차에 없는 항목입니다')
    if (targets.some((r) => r.title === '')) throw invalidField('rowIds', '제목이 없는 항목이 있습니다')
    await this.requireQuota(actor)

    const principles = await this.principles.withText(actor, `${project.division}/${project.code}`)
    const numbers = outlineNumbers(rows)
    const runId = uuid7()
    const claimed = await this.db.transaction(async () => {
      const ids = await this.store.claim(projectId, [...wanted], runId, actor.userId)
      if (ids.length === 0) throw new DomainError('conflict', '이미 내용을 쓰는 중입니다')
      await this.record(projectId, AUDIT_REQUESTED, {
        runId,
        promptVersion: CONTENT_PROMPT_VERSION,
        rows: ids.length,
      })
      return new Set(ids)
    })
    const job: Job = {
      projectId,
      runId,
      userId: actor.userId,
      instruction,
      outline: rows.map((r, i) => `${numbers[i]} ${r.title}`).join('\n'),
      numbered: new Map(rows.map((row, i) => [row.id, { row, number: numbers[i] ?? '' }])),
      principles: new Map(principles.map((p) => [p.code, p])),
    }
    // 목차 순서대로 묶는다
    const queue = batches(
      targets.map((r) => r.id).filter((id) => claimed.has(id)),
      BATCH_ROWS,
    )
    this.runner.run(`제안서 내용 ${runId}`, () => this.writeAll(job, queue))
    return { rowIds: [...claimed] }
  }

  private async writeAll(job: Job, queue: string[][]): Promise<void> {
    const deadline = Date.now() + TOTAL_MS
    const worker = async () => {
      for (let batch = queue.shift(); batch; batch = queue.shift()) {
        const left = deadline - Date.now()
        if (left >= MIN_BATCH_MS)
          try {
            for (const [rowId, body] of await this.write(job, batch, left))
              await this.store.finish(job.projectId, job.runId, rowId, body, job.userId)
          } catch (error) {
            this.logger.warn(`${job.runId} 제안서 내용 실패: ${ModelFailure.of(error).message}`)
          }
        // 끝난 줄은 이미 running이 아니라서 못 쓴 줄만 바뀐다
        await this.store.fail(job.runId, batch)
      }
    }
    await Promise.all(Array.from({ length: PARALLEL }, worker))
  }

  private async write(job: Job, rowIds: string[], timeoutMs: number) {
    const targets = rowIds.flatMap((id) => {
      const found = job.numbered.get(id)
      if (!found) return []
      const { row, number } = found
      return [
        [
          `<target id="${id}">`,
          `제목: ${number} ${row.title}`,
          row.gist ? `작성 요지: ${row.gist}` : '',
          ...row.principles.flatMap((code) => {
            const p = job.principles.get(code)
            return p ? [principleText(p)] : []
          }),
          '</target>',
        ]
          .filter(Boolean)
          .join('\n'),
      ]
    })
    const { text } = redact(
      [
        `<outline>\n${job.outline}\n</outline>`,
        `<targets>\n${targets.join('\n')}\n</targets>`,
        ...(job.instruction ? [`<instruction>\n${job.instruction}\n</instruction>`] : []),
      ].join('\n\n'),
    )
    const settings = await this.settings.read()
    const result = await this.model.run({
      instructions: CONTENT_INSTRUCTIONS,
      parts: [{ type: 'text', text }],
      tools: [
        submitTool(
          CONTENT_SUBMIT,
          '항목별 캐치프레이즈와 장표를 낸다(한 번)',
          contentSubmission,
        ) as AgentTool,
      ],
      submitTool: CONTENT_SUBMIT,
      maxToolCalls: 1,
      timeoutMs,
      ...modelChoices(settings, this.model),
    })
    return cleanContents(
      readSubmission(contentSubmission, result.submitted, {
        logger: this.logger,
        requestId: job.runId,
        what: '제안서 내용',
        fallbackUsed: result.fallbackUsed,
      }),
      new Set(rowIds),
    )
  }

  private async one(projectId: string, rowId: string): Promise<OutlineContentView> {
    const [found] = await this.store.list(projectId, rowId)
    if (!found) throw new DomainError('not-found', '내용 없음')
    return outlineContentView(found)
  }

  private async requireRow(projectId: string, rowId: string): Promise<void> {
    const saved = await this.outlines.outline(projectId)
    if (!saved?.rows.some((r) => r.id === rowId)) throw new DomainError('not-found', '목차에 없는 항목')
  }

  private record(projectId: string, action: string, after: Record<string, unknown>): Promise<void> {
    return this.audit.record({ action, targetType: 'project', targetId: projectId, after })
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
      where: { action: AUDIT_REQUESTED, actorId: actor.userId, occurredAt: { gte: kstDayStart(now) } },
    })
    if (quotaExceeded(used, OUTLINE_CONTENT_DAILY_LIMIT))
      throw new DomainError('ai-quota-exceeded', '하루 내용 쓰기 한도 초과', {
        data: { resetsAt: quotaResetAt(now).toISOString(), dailyLimit: OUTLINE_CONTENT_DAILY_LIMIT },
      })
  }
}
