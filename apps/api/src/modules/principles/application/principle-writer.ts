import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea, Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { lockOf } from '../../../shared/http/if-match.js'
import { AuditRecorder } from '../../audit/index.js'
import {
  ArtifactKernel,
  ArtifactReader,
  ArtifactSources,
  etagOf,
  formatCitation,
  isEditableVersion,
  parseCitation,
  syncDivisions,
  UpdateMetadataHandler,
  ArtifactProjects,
} from '../../artifacts/index.js'
import { areasOf, canEditPrinciple, forbiddenScopeChanges } from '../domain/principle-access.js'
import {
  type AnyPrincipleBody,
  emptyBodyV2,
  fitResponse,
  fromV1,
  NAME_MAX,
  parseAnyBody,
  parseBody,
  parseBodyV2,
  parseScope,
  PRINCIPLE_SCHEMA,
  PRINCIPLE_SCHEMA_V1,
  type PrincipleBodyV2,
  type PrincipleScope,
  type RequirementResponse,
  scopeClients,
  scopeDivisions,
  summaryOfAny,
} from '../domain/principle-body.js'
import { insideArea, REVIEW_REPOSITORY, type ReviewRepository } from '../../reviews/index.js'
import { PRINCIPLE_REPOSITORY, type PrincipleRepository } from './principle.repository.js'

/** 본문 칸. @1 칸(rationale·implications)과 @2 칸이 섞여 들어오면 버전의 판에 맞지 않는 칸을 거부한다 */
export interface PrincipleBodyFields {
  statement?: string | undefined
  // principle@1
  rationale?: string | undefined
  implications?: string | undefined
  // principle@2
  problem?: string | undefined
  benefits?: string[] | undefined
  dos?: string[] | undefined
  donts?: string[] | undefined
  checks?: string[] | undefined
  exceptions?: PrincipleBodyV2['exceptions'] | undefined
  impacts?: PrincipleBodyV2['impacts'] | undefined
  /** 요구사항 원칙만(061) */
  response?: RequirementResponse | undefined
}

export interface CreatePrincipleInput extends PrincipleBodyFields {
  area: ArchitectArea
  name: string
  scope: PrincipleScope
  relatedCitations?: string[] | undefined
  termIds?: string[] | undefined
  tags?: string[] | undefined
  /** 067 `{부문}/{코드}`. 범위에 든 고객사의 프로젝트만 */
  projectCode?: string | undefined
}

export interface PrincipleDraftChange extends PrincipleBodyFields {
  name?: string | undefined
  scope?: PrincipleScope | undefined
  relatedCitations?: string[] | undefined
}

const V1_ONLY = ['rationale', 'implications'] as const
const V2_ONLY = [
  'problem',
  'benefits',
  'dos',
  'donts',
  'checks',
  'exceptions',
  'impacts',
  'response',
] as const

/** 빈 값(빈 글·빈 목록)은 판이 달라도 해가 없으니 넘기고, 내용이 있는 다른 판 칸만 막는다 */
function hasContent(value: unknown): boolean {
  if (value === undefined || value === null) return false
  if (typeof value === 'string') return value.trim().length > 0
  if (Array.isArray(value)) return value.some(hasContent)
  if (typeof value === 'object') return Object.values(value).some(hasContent)
  return true
}

function rejectForeignFields(schema: string, fields: PrincipleBodyFields): void {
  const foreign = schema === PRINCIPLE_SCHEMA ? V1_ONLY : V2_ONLY
  const used = foreign.filter((f) => hasContent(fields[f]))
  if (used.length > 0)
    throw new DomainError('validation', '이 버전의 본문 형식에 없는 항목', {
      errors: used.map((field) => ({
        field,
        message:
          schema === PRINCIPLE_SCHEMA
            ? '실행형 원칙(principle@2)에는 이 항목이 없습니다'
            : '이전 형식(principle@1) 초안에는 이 항목이 없습니다',
      })),
    })
}

/** 현재 본문에 바뀐 칸만 덮어 판에 맞게 다시 검증한다 */
function mergeBody(
  current: AnyPrincipleBody,
  change: PrincipleBodyFields & { scope?: PrincipleScope | undefined },
): AnyPrincipleBody {
  rejectForeignFields(current.schema, change)
  if (current.schema === PRINCIPLE_SCHEMA_V1) {
    const b = current.body
    return {
      schema: PRINCIPLE_SCHEMA_V1,
      body: parseBody({
        statement: change.statement ?? b.statement,
        rationale: change.rationale ?? b.rationale,
        implications: change.implications ?? b.implications,
        scope: change.scope ?? b.scope,
      }),
    }
  }
  const b = current.body
  return {
    schema: PRINCIPLE_SCHEMA,
    body: parseBodyV2({
      statement: change.statement ?? b.statement,
      problem: change.problem ?? b.problem,
      benefits: change.benefits ?? b.benefits,
      dos: change.dos ?? b.dos,
      donts: change.donts ?? b.donts,
      checks: change.checks ?? b.checks,
      exceptions: change.exceptions ?? b.exceptions,
      impacts: change.impacts ?? b.impacts,
      ...((change.response ?? b.response) ? { response: change.response ?? b.response } : {}),
      scope: change.scope ?? b.scope,
    }),
  }
}

/** 요구사항 원칙이 아니면 대응 전략을 뺀다(061) */
function fitAny(name: string, body: AnyPrincipleBody): AnyPrincipleBody {
  return body.schema === PRINCIPLE_SCHEMA
    ? { schema: PRINCIPLE_SCHEMA, body: fitResponse(name, body.body) }
    : body
}

function checkName(name: string): string {
  const trimmed = name.trim()
  if (trimmed.length < 1 || trimmed.length > NAME_MAX)
    throw new DomainError('validation', '원칙 이름 오류', {
      errors: [{ field: 'name', message: `이름은 1~${NAME_MAX}자입니다` }],
    })
  return trimmed
}

@Injectable()
export class PrincipleWriter {
  constructor(
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(UpdateMetadataHandler) private readonly metadata: UpdateMetadataHandler,
    @Inject(ArtifactProjects) private readonly projects: ArtifactProjects,
    @Inject(PRINCIPLE_REPOSITORY) private readonly principles: PrincipleRepository,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
    @Inject(ArtifactSources) private readonly sources: ArtifactSources,
  ) {}

  async create(actor: Subject, input: CreatePrincipleInput): Promise<{ code: string }> {
    if (!areasOf(actor).includes(input.area))
      throw new DomainError('forbidden', `${input.area} 원칙 작성 권한 없음`)
    // 새 원칙은 늘 실행형(principle@2, 010 FR-003)
    const name = checkName(input.name)
    const merged = fitAny(
      name,
      mergeBody({ schema: PRINCIPLE_SCHEMA, body: emptyBodyV2(input.scope) }, input),
    )
    const body = merged.body
    const divisions = scopeDivisions(body.scope)
    if (forbiddenScopeChanges(actor, input.area, [], divisions).length > 0)
      throw new DomainError('forbidden', '권한 없는 사업부문')
    return insideArea('PRN', () =>
      this.db.transaction(async () => {
        const { code } = await this.kernel.create(actor, {
          type: 'PRN',
          architectArea: input.area,
          divisionCodes: divisions,
          title: name,
          summary: summaryOfAny(merged),
          body,
          bodySchema: merged.schema,
        })
        const { artifact } = await this.reader.visible(actor, code)
        await this.principles.createPrinciple(artifact.snapshot.id)
        await this.kernel.setClients(actor, code, scopeClients(body.scope))
        await this.reviews.addEditor(artifact.latest.id, actor.userId)
        await this.syncRelated(actor, code, 1, input.relatedCitations)
        if (input.termIds !== undefined || input.tags !== undefined)
          await this.metadata.execute(actor, code, etagOf(artifact.snapshot.lock), {
            termIds: input.termIds,
            tags: input.tags,
          })
        if (input.projectCode) await this.projects.assign(actor, code, input.projectCode)
        await this.audit.record({
          action: 'principle.created',
          targetType: 'artifact',
          targetId: code,
          after: { area: input.area, scope: body.scope },
        })
        return { code }
      }),
    )
  }

  /**
   * 승인된 원칙의 내용으로 새 초안을 만든다(053 "이 내용으로 새 초안"). 범위는 새로 고르고, 출처(원본@판)를 남긴다.
   * 관련 원칙·태그는 옮기지 않는다 — 새 맥락에서 다시 고른다
   */
  async copy(actor: Subject, sourceCode: string, scope: PrincipleScope): Promise<{ code: string }> {
    const { artifact } = await this.reader.visible(actor, sourceCode)
    const approved = artifact.approved
    const area = artifact.snapshot.architectArea
    if (artifact.snapshot.type !== 'PRN' || !area) throw new DomainError('not-found', '원칙 없음')
    if (!approved) throw new DomainError('conflict', '승인된 판이 있어야 복사할 수 있습니다')
    if (!areasOf(actor).includes(area)) throw new DomainError('forbidden', `${area} 원칙 작성 권한 없음`)
    const source = parseAnyBody(approved.bodySchema, approved.body)
    const merged = fitAny(approved.title, { ...source, body: { ...source.body, scope } } as typeof source)
    const divisions = scopeDivisions(scope)
    if (forbiddenScopeChanges(actor, area, [], divisions).length > 0)
      throw new DomainError('forbidden', '권한 없는 사업부문')
    return insideArea('PRN', () =>
      this.db.transaction(async () => {
        const { code } = await this.kernel.create(actor, {
          type: 'PRN',
          architectArea: area,
          divisionCodes: divisions,
          title: approved.title,
          summary: summaryOfAny(merged),
          body: merged.body,
          bodySchema: merged.schema,
        })
        const created = await this.reader.visible(actor, code)
        await this.principles.createPrinciple(created.artifact.snapshot.id)
        await this.kernel.setClients(actor, code, scopeClients(scope))
        await this.reviews.addEditor(created.artifact.latest.id, actor.userId)
        await this.sources.link(code, { code: sourceCode, versionNo: approved.versionNo })
        await this.audit.record({
          action: 'principle.created',
          targetType: 'artifact',
          targetId: code,
          after: { area, scope, copiedFrom: formatCitation(sourceCode, approved.versionNo) },
        })
        return { code }
      }),
    )
  }

  async saveDraft(
    actor: Subject,
    code: string,
    versionNo: number,
    ifMatch: string | undefined,
    change: PrincipleDraftChange,
  ): Promise<void> {
    const lock = lockOf(ifMatch)
    await insideArea('PRN', () =>
      this.db.transaction(async () => {
        const { artifact, versions } = await this.reader.visible(actor, code)
        const version = versions.find((v) => v.versionNo === versionNo)
        if (!version) throw new DomainError('not-found', '버전 없음')
        const area = artifact.snapshot.architectArea
        if (!area || !canEditPrinciple(actor, area, artifact.snapshot.divisionCodes))
          throw new DomainError('forbidden', '원칙 편집 권한 없음')
        if (!isEditableVersion(version)) throw new DomainError('conflict', '작성 중·반려 버전만 고칠 수 있음')
        if (version.lock !== lock) throw new DomainError('conflict', '다른 변경이 먼저 저장됨')

        // 판은 버전에 기록된 그대로 — 010 이전에 만든 @1 초안은 @1로 계속 고친다
        const current = parseAnyBody(version.bodySchema, version.body)
        const next = fitAny(change.name ?? version.title, mergeBody(current, change))
        const before = scopeDivisions(current.body.scope)
        const after = scopeDivisions(next.body.scope)
        if (forbiddenScopeChanges(actor, area, before, after).length > 0)
          throw new DomainError('forbidden', '권한 없는 사업부문')

        await this.kernel.editDraft(
          actor,
          code,
          versionNo,
          lock,
          {
            ...(change.name !== undefined ? { title: checkName(change.name) } : {}),
            summary: summaryOfAny(next),
            body: next.body,
          },
          { quiet: true },
        )
        if (change.relatedCitations !== undefined)
          await this.syncRelated(actor, code, versionNo, change.relatedCitations)
        if (await this.reviews.addEditor(version.id, actor.userId))
          await this.audit.record({
            action: 'principle.draft_edited',
            targetType: 'artifact',
            targetId: code,
            after: { citation: formatCitation(code, versionNo) },
          })
        await this.syncDivisions(actor, code)
      }),
    )
  }

  async revise(actor: Subject, code: string): Promise<{ versionNo: number; created: boolean }> {
    return insideArea('PRN', () =>
      this.db.transaction(async () => {
        const { artifact } = await this.reader.visible(actor, code)
        const area = artifact.snapshot.architectArea
        if (artifact.snapshot.type !== 'PRN' || !area) throw new DomainError('not-found', '원칙 없음')
        if (!canEditPrinciple(actor, area, artifact.snapshot.divisionCodes))
          throw new DomainError('forbidden', '원칙 편집 권한 없음')
        const result = await this.kernel.revise(actor, code)
        if (result.created) {
          await this.upgradeDraft(actor, code, result.versionNo)
          const { artifact: next } = await this.reader.visible(actor, code)
          await this.reviews.addEditor(next.latest.id, actor.userId)
          await this.syncDivisions(actor, code)
        }
        return result
      }),
    )
  }

  syncDivisions(actor: Subject, code: string): Promise<void> {
    return syncDivisions(this.reader, this.kernel, actor, code, parseScope)
  }

  /** 커널이 승인본(@1)을 그대로 복사한 새 버전을 내용을 옮긴 실행형 초안으로 바꾼다(010 FR-004) */
  private async upgradeDraft(actor: Subject, code: string, versionNo: number): Promise<void> {
    const { versions } = await this.reader.visible(actor, code)
    const draft = versions.find((v) => v.versionNo === versionNo)
    if (!draft || draft.bodySchema === PRINCIPLE_SCHEMA) return
    const body = fromV1(parseBody(draft.body))
    await this.kernel.editDraft(
      actor,
      code,
      versionNo,
      draft.lock,
      {
        summary: summaryOfAny({ schema: PRINCIPLE_SCHEMA, body }),
        body,
        bodySchema: PRINCIPLE_SCHEMA,
      },
      { quiet: true },
    )
  }

  private async syncRelated(
    actor: Subject,
    code: string,
    versionNo: number,
    citations: readonly string[] | undefined,
  ): Promise<void> {
    if (citations === undefined) return
    for (const citation of citations) {
      const parsed = parseCitation(citation)
      if (!parsed || !parsed.code.startsWith('PRN-') || parsed.code === code)
        throw new DomainError('validation', '관련 원칙 오류', {
          errors: [{ field: 'relatedCitations', message: '다른 원칙의 CODE@vN만 연결할 수 있습니다' }],
        })
    }
    await this.kernel.setReferences(actor, { code, versionNo }, 'relates', [...new Set(citations)])
  }
}
