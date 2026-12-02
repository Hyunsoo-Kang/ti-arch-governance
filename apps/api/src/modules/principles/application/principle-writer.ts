import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea, DivisionCode, Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import {
  ArtifactKernel,
  ArtifactReader,
  etagOf,
  formatCitation,
  parseCitation,
  UpdateMetadataHandler,
} from '../../artifacts/index.js'
import { areasOf, canEditPrinciple, forbiddenScopeChanges } from '../domain/principle-access.js'
import {
  NAME_MAX,
  parseBody,
  PRINCIPLE_SCHEMA_V1,
  type PrincipleBody,
  type PrincipleScope,
  scopeDivisions,
  summaryOf,
} from '../domain/principle-body.js'
import { insideArea, REVIEW_REPOSITORY, type ReviewRepository } from '../../reviews/index.js'
import { PRINCIPLE_REPOSITORY, type PrincipleRepository } from './principle.repository.js'

export interface CreatePrincipleInput {
  area: ArchitectArea
  name: string
  statement: string
  rationale: string
  implications: string
  scope: PrincipleScope
  relatedCitations?: string[] | undefined
  termIds?: string[] | undefined
  tags?: string[] | undefined
}

export interface PrincipleDraftChange {
  name?: string | undefined
  statement?: string | undefined
  rationale?: string | undefined
  implications?: string | undefined
  scope?: PrincipleScope | undefined
  relatedCitations?: string[] | undefined
}

const EDITABLE = new Set(['draft', 'rejected'])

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
    @Inject(PRINCIPLE_REPOSITORY) private readonly principles: PrincipleRepository,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  async create(actor: Subject, input: CreatePrincipleInput): Promise<{ code: string }> {
    if (!areasOf(actor).includes(input.area))
      throw new DomainError('forbidden', `${input.area} 원칙 작성 권한 없음`)
    const body = parseBody({
      statement: input.statement,
      rationale: input.rationale,
      implications: input.implications,
      scope: input.scope,
    })
    const divisions = scopeDivisions(body.scope)
    if (forbiddenScopeChanges(actor, input.area, [], divisions).length > 0)
      throw new DomainError('forbidden', '권한 없는 사업부문')
    const name = checkName(input.name)
    return insideArea('PRN', () =>
      this.db.transaction(async () => {
        const { code } = await this.kernel.create(actor, {
          type: 'PRN',
          architectArea: input.area,
          divisionCodes: divisions,
          title: name,
          summary: summaryOf(body.statement),
          body,
          bodySchema: PRINCIPLE_SCHEMA_V1,
        })
        const { artifact } = await this.reader.visible(actor, code)
        await this.principles.createPrinciple(artifact.snapshot.id)
        await this.reviews.addEditor(artifact.latest.id, actor.userId)
        await this.syncRelated(actor, code, 1, input.relatedCitations)
        if (input.termIds !== undefined || input.tags !== undefined)
          await this.metadata.execute(actor, code, etagOf(artifact.snapshot.lock), {
            termIds: input.termIds,
            tags: input.tags,
          })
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

  async saveDraft(
    actor: Subject,
    code: string,
    versionNo: number,
    ifMatch: string | undefined,
    change: PrincipleDraftChange,
  ): Promise<void> {
    const lock = Number(ifMatch?.replaceAll('"', ''))
    if (!ifMatch || !Number.isInteger(lock))
      throw new DomainError('validation', 'If-Match 헤더가 필요합니다', {
        errors: [{ field: 'If-Match', message: '필요합니다' }],
      })
    await insideArea('PRN', () =>
      this.db.transaction(async () => {
        const { artifact, versions } = await this.reader.visible(actor, code)
        const version = versions.find((v) => v.versionNo === versionNo)
        if (!version) throw new DomainError('not-found', '버전 없음')
        const area = artifact.snapshot.architectArea
        if (!area || !canEditPrinciple(actor, area, artifact.snapshot.divisionCodes))
          throw new DomainError('forbidden', '원칙 편집 권한 없음')
        if (!EDITABLE.has(version.status) || version.approvedAt)
          throw new DomainError('conflict', '작성 중·반려 버전만 고칠 수 있음')
        if (version.lock !== lock) throw new DomainError('conflict', '다른 변경이 먼저 저장됨')

        const current = parseBody(version.body)
        const next: PrincipleBody = parseBody({
          statement: change.statement ?? current.statement,
          rationale: change.rationale ?? current.rationale,
          implications: change.implications ?? current.implications,
          scope: change.scope ?? current.scope,
        })
        const before = scopeDivisions(current.scope)
        const after = scopeDivisions(next.scope)
        if (forbiddenScopeChanges(actor, area, before, after).length > 0)
          throw new DomainError('forbidden', '권한 없는 사업부문')

        let currentLock = lock
        if (version.status === 'rejected') {
          await this.kernel.transition(actor, code, versionNo, 'draft')
          currentLock += 1
        }
        await this.kernel.editDraft(
          actor,
          code,
          versionNo,
          currentLock,
          {
            ...(change.name !== undefined ? { title: checkName(change.name) } : {}),
            summary: summaryOf(next.statement),
            body: next,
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
        if (!artifact.approved) throw new DomainError('conflict', '승인된 버전이 있어야 개정할 수 있음')
        const result = await this.kernel.revise(actor, code)
        if (result.created) {
          const { artifact: next } = await this.reader.visible(actor, code)
          await this.reviews.addEditor(next.latest.id, actor.userId)
          await this.syncDivisions(actor, code)
        }
        return result
      }),
    )
  }

  async syncDivisions(actor: Subject, code: string): Promise<void> {
    const { artifact } = await this.reader.visible(actor, code)
    const open = artifact.versions.filter((v) => !v.approvedAt && EDITABLE_OR_REVIEW.has(v.status))
    const scopes = [artifact.approved, ...open].flatMap((v) => (v ? [parseBody(v.body).scope] : []))
    const union = [...new Set(scopes.flatMap(scopeDivisions))] as DivisionCode[]
    // 전사 공통과 부문이 섞이면 전사 공통을 남겨 승인본이 계속 모두에게 보이게 한다(ADR-0019)
    await this.kernel.setDivisions(
      actor,
      code,
      union.includes('COMMON') || union.length === 0 ? ['COMMON'] : union,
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

const EDITABLE_OR_REVIEW = new Set(['draft', 'rejected', 'in_review'])
