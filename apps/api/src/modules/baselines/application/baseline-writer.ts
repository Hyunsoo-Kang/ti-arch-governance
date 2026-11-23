import { Inject, Injectable } from '@nestjs/common'
import {
  type ArchitectArea,
  areasOf,
  canEditAreaDocument,
  type DivisionCode,
  forbiddenScopeChanges,
  type Subject,
} from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import { ArtifactKernel, ArtifactReader, formatCitation, parseCitation } from '../../artifacts/index.js'
import { insideArea, REVIEW_REPOSITORY, type ReviewRepository } from '../../reviews/index.js'
import { TechnologyService } from '../../taxonomy/index.js'
import {
  BASELINE_SCHEMA,
  type BaselineBody,
  type BaselineScope,
  checkItemShape,
  type CheckedItem,
  checkName,
  checkOverview,
  checkReplacements,
  coversScope,
  emptyBody,
  type ItemInput,
  ITEMS_MAX,
  parseBody,
  scopeDivisions,
  scopeSchema,
  summaryOf,
} from '../domain/baseline-body.js'
import { assignNumbers } from '../domain/item-numbering.js'
import { normalizeSpecs, readTemplate } from '../../../shared/spec/spec-field.js'
import { BASELINE_REPOSITORY, type BaselineRepository } from './baseline.repository.js'

export interface CreateBaselineInput {
  area: ArchitectArea
  name: string
  scope: BaselineScope
  overview?: string | undefined
}

export interface BaselineDraftChange {
  name: string
  scope: BaselineScope
  overview: string
  items: ItemInput[]
  /** 근거 원칙 인용(PRN-…@vN) */
  grounds: string[]
  /** 기반 기준선 인용(BSL-…@vN) 또는 null */
  base: string | null
}

type Loaded = Awaited<ReturnType<ArtifactReader['visible']>>
type Artifact = Loaded['artifact']
type Version = Loaded['versions'][number]

const EDITABLE = new Set(['draft', 'rejected'])
const OPEN = new Set(['draft', 'rejected', 'in_review'])

function lockOf(ifMatch: string | undefined): number {
  const lock = Number(ifMatch?.replaceAll('"', ''))
  if (!ifMatch || !Number.isInteger(lock))
    throw new DomainError('validation', 'If-Match 헤더가 필요합니다', {
      errors: [{ field: 'If-Match', message: '필요합니다' }],
    })
  return lock
}

function invalid(field: string, message: string): DomainError {
  return new DomainError('validation', message, { errors: [{ field, message }] })
}

/** 기준선 작성·저장·개정(US1·US5). 커널 공개 API만 쓰고 항목 행은 같은 트랜잭션에서 맞춘다. */
@Injectable()
export class BaselineWriter {
  constructor(
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(TechnologyService) private readonly technologies: TechnologyService,
    @Inject(BASELINE_REPOSITORY) private readonly baselines: BaselineRepository,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
  ) {}

  async create(actor: Subject, input: CreateBaselineInput): Promise<{ code: string }> {
    if (!areasOf(actor).includes(input.area))
      throw new DomainError('forbidden', `${input.area} 기준선 작성 권한 없음`)
    const scope = this.checkScope(input.scope)
    const divisions = scopeDivisions(scope)
    if (forbiddenScopeChanges(actor, input.area, [], divisions).length > 0)
      throw new DomainError('forbidden', '권한 없는 사업부문')
    const body: BaselineBody = { ...emptyBody(scope), overview: checkOverview(input.overview ?? '') }
    const name = checkName(input.name)
    return insideArea('BSL', () =>
      this.db.transaction(async () => {
        const { code } = await this.kernel.create(actor, {
          type: 'BSL',
          architectArea: input.area,
          divisionCodes: divisions,
          title: name,
          summary: summaryOf(body.overview),
          body,
          bodySchema: BASELINE_SCHEMA,
        })
        const { artifact } = await this.reader.visible(actor, code)
        await this.baselines.create(artifact.snapshot.id)
        await this.reviews.addEditor(artifact.latest.id, actor.userId)
        await this.audit.record({
          action: 'baseline.created',
          targetType: 'artifact',
          targetId: code,
          after: { area: input.area, scope },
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
    change: BaselineDraftChange,
  ): Promise<void> {
    const lock = lockOf(ifMatch)
    await insideArea('BSL', () =>
      this.db.transaction(async () => {
        const { artifact, version } = await this.loadEditable(actor, code, versionNo)
        if (version.lock !== lock) throw new DomainError('conflict', '다른 변경이 먼저 저장됨')
        const area = artifact.snapshot.architectArea as ArchitectArea
        const current = parseBody(version.body)
        const scope = this.checkScope(change.scope)
        if (
          forbiddenScopeChanges(actor, area, scopeDivisions(current.scope), scopeDivisions(scope)).length > 0
        )
          throw new DomainError('forbidden', '권한 없는 사업부문')
        if (change.items.length > ITEMS_MAX) throw invalid('items', `기준 항목은 ${ITEMS_MAX}개까지입니다`)

        const items = await this.checkItems(change.items, current)
        const row = await this.baselines.baseline(artifact.snapshot.id)
        if (!row) throw new DomainError('not-found', '기준선 없음')
        const numbered = assignNumbers(items, new Set(current.items.map((i) => i.no)), row.nextItemNo)
        checkReplacements(numbered.items)
        const next: BaselineBody = { overview: checkOverview(change.overview), scope, items: numbered.items }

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
          { title: checkName(change.name), summary: summaryOf(next.overview), body: next },
          { quiet: true },
        )
        await this.baselines.replaceItems(version.id, next.items)
        if (numbered.nextNo !== row.nextItemNo)
          await this.baselines.setNextItemNo(artifact.snapshot.id, numbered.nextNo)
        await this.syncGrounds(actor, code, versionNo, version, scope, change.grounds)
        await this.syncBase(actor, artifact, code, versionNo, version, scope, change.base)
        if (await this.reviews.addEditor(version.id, actor.userId))
          await this.audit.record({
            action: 'baseline.draft_edited',
            targetType: 'artifact',
            targetId: code,
            after: { citation: formatCitation(code, versionNo) },
          })
        await this.syncDivisions(actor, code)
      }),
    )
  }

  async revise(actor: Subject, code: string): Promise<{ versionNo: number; created: boolean }> {
    return insideArea('BSL', () =>
      this.db.transaction(async () => {
        const { artifact } = await this.reader.visible(actor, code)
        const area = artifact.snapshot.architectArea
        if (artifact.snapshot.type !== 'BSL' || !area) throw new DomainError('not-found', '기준선 없음')
        if (!canEditAreaDocument(actor, area, artifact.snapshot.divisionCodes))
          throw new DomainError('forbidden', '기준선 편집 권한 없음')
        const approved = artifact.approved
        if (!approved) throw new DomainError('conflict', '승인된 버전이 있어야 개정할 수 있음')
        const result = await this.kernel.revise(actor, code)
        if (!result.created) return result
        const { artifact: next } = await this.reader.visible(actor, code)
        const draft = next.latest
        await this.baselines.replaceItems(draft.id, parseBody(draft.body).items)
        await this.copyReferences(actor, code, approved.id, draft.versionNo)
        await this.reviews.addEditor(draft.id, actor.userId)
        await this.syncDivisions(actor, code)
        return result
      }),
    )
  }

  /** 산출물 부문 = 승인본 범위 ∪ 열린 초안 범위(002 P1과 같음). */
  async syncDivisions(actor: Subject, code: string): Promise<void> {
    const { artifact } = await this.reader.visible(actor, code)
    const open = artifact.versions.filter((v) => !v.approvedAt && OPEN.has(v.status))
    const scopes = [artifact.approved, ...open].flatMap((v) => (v ? [parseBody(v.body).scope] : []))
    const union = [...new Set(scopes.flatMap(scopeDivisions))] as DivisionCode[]
    await this.kernel.setDivisions(
      actor,
      code,
      union.includes('COMMON') || union.length === 0 ? ['COMMON'] : union,
    )
  }

  private checkScope(scope: BaselineScope): BaselineScope {
    const parsed = scopeSchema.safeParse(scope)
    if (!parsed.success) throw invalid('scope', '적용 범위는 전사 공통 또는 사업부문 1개 이상입니다')
    const value = parsed.data
    return value.kind === 'divisions' ? { kind: 'divisions', codes: [...new Set(value.codes)].sort() } : value
  }

  /**
   * 항목 형식과 대상 확인(data-model Item.technologyId·Item.categoryId).
   * 기술은 병합을 해석한 최종 기술로 정리하고, 새로 쓰는 사용 중지 기술·카테고리는 거부한다.
   */
  private async checkItems(items: readonly ItemInput[], current: BaselineBody): Promise<CheckedItem[]> {
    const shaped = items.map((item, index) => checkItemShape(item, index))
    const resolved = await this.technologies.resolve(shaped.map((i) => i.technologyId))
    const previous = new Map(current.items.map((i) => [i.no, i]))
    const categories = new Map(
      (
        await this.db.client.taxonomyTerm.findMany({
          where: { id: { in: [...new Set(shaped.map((i) => i.categoryId))] }, scheme: 'tech_category' },
          select: { id: true, active: true, parentId: true, specTemplate: true },
        })
      ).map((t) => [t.id, t]),
    )
    return shaped.map((item, index) => {
      const tech = resolved.get(item.technologyId)
      const before = item.no !== undefined ? previous.get(item.no) : undefined
      if (!tech) throw invalid(`items.${index}.technologyId`, '기술 목록에 없는 기술입니다')
      if (!tech.active && before?.technologyId !== item.technologyId && before?.technologyId !== tech.id)
        throw invalid(`items.${index}.technologyId`, '사용 중지된 기술은 새로 고를 수 없습니다')
      const category = categories.get(item.categoryId)
      if (!category) throw invalid(`items.${index}.categoryId`, '기술 카테고리가 아닙니다')
      const unchanged = before?.categoryId === item.categoryId
      if (!category.active && !unchanged)
        throw invalid(`items.${index}.categoryId`, '사용 중지된 카테고리는 새로 고를 수 없습니다')
      // FR-031: 항목은 소분류만 가리킨다(예전 한 단계 카테고리는 그대로 둘 때만 허용)
      if (category.parentId === null && !unchanged)
        throw invalid(`items.${index}.categoryId`, '대분류가 아니라 소분류를 골라 주세요')
      const { specs: specInputs, ...rest } = item
      const specs = normalizeSpecs(specInputs ?? [], readTemplate(category.specTemplate), `items.${index}`)
      return { ...rest, technologyId: tech.id, specs }
    })
  }

  private async syncGrounds(
    actor: Subject,
    code: string,
    versionNo: number,
    version: Version,
    baselineScope: BaselineScope,
    citations: readonly string[],
  ): Promise<void> {
    const unique = [...new Set(citations)]
    if (unique.length > 20) throw invalid('grounds', '근거 원칙은 20개까지입니다')
    const existing = new Set(await this.citationsOf(version.id, 'grounds'))
    const scope = scopeDivisions(baselineScope)
    for (const citation of unique) {
      const parsed = parseCitation(citation)
      if (!parsed || !parsed.code.startsWith('PRN-'))
        throw invalid('grounds', '근거는 원칙 인용(PRN-…@vN)이어야 합니다')
      if (existing.has(citation)) continue
      const target = await this.reader.visible(actor, parsed.code).catch(() => null)
      const pinned = target?.artifact.approved
      if (
        !target ||
        !pinned ||
        pinned.versionNo !== parsed.versionNo ||
        target.artifact.snapshot.lifecycle !== 'active'
      )
        throw invalid('grounds', `${citation}은 현재 승인된 원칙 버전이 아닙니다`)
      if (!coversScope(scopeDivisions(scopeSchema.parse((pinned.body as { scope: unknown }).scope)), scope))
        throw new DomainError('grounds-scope', `${citation}의 적용 범위가 기준선 범위를 덮지 않습니다`)
    }
    await this.kernel.setReferences(actor, { code, versionNo }, 'grounds', unique)
  }

  private async syncBase(
    actor: Subject,
    artifact: Artifact,
    code: string,
    versionNo: number,
    version: Version,
    scope: BaselineScope,
    citation: string | null,
  ): Promise<void> {
    const existing = await this.citationsOf(version.id, 'extends')
    if (citation === null || scope.kind === 'common') {
      if (citation !== null) throw invalid('base', '전사 공통 기준선은 기반을 가질 수 없습니다')
      if (existing.length > 0) await this.kernel.setReferences(actor, { code, versionNo }, 'extends', [])
      return
    }
    if (existing.includes(citation)) return
    const parsed = parseCitation(citation)
    const target = parsed?.code.startsWith('BSL-')
      ? await this.reader.visible(actor, parsed.code).catch(() => null)
      : null
    const approved = target?.artifact.approved
    if (
      !parsed ||
      !target ||
      !approved ||
      parsed.code === code ||
      approved.versionNo !== parsed.versionNo ||
      target.artifact.snapshot.lifecycle !== 'active' ||
      target.artifact.snapshot.architectArea !== artifact.snapshot.architectArea ||
      parseBody(approved.body).scope.kind !== 'common'
    )
      throw invalid('base', '기반은 같은 영역 전사 공통 기준선의 현재 승인 버전이어야 합니다')
    await this.kernel.setReferences(actor, { code, versionNo }, 'extends', [citation])
  }

  /** 개정 초안에 직전 승인본의 근거·기반을 옮긴다. 폐기·대체된 대상은 옮기지 않는다(사전 검사가 다시 묻는다). */
  private async copyReferences(
    actor: Subject,
    code: string,
    fromVersionId: string,
    versionNo: number,
  ): Promise<void> {
    for (const relation of ['grounds', 'extends'] as const)
      for (const citation of await this.citationsOf(fromVersionId, relation))
        await this.kernel
          .addReference(actor, { code, versionNo }, citation, relation)
          .catch((error: unknown) => {
            if (!(error instanceof DomainError) || error.code !== 'invalid-reference') throw error
          })
  }

  private async citationsOf(versionId: string, relation: 'grounds' | 'extends'): Promise<string[]> {
    const rows = await this.db.client.artifactReference.findMany({
      where: { fromVersionId: versionId, relation },
      select: { toVersionNo: true, to: { select: { code: true } } },
      orderBy: { createdAt: 'asc' },
    })
    return rows.map((r) => formatCitation(r.to.code, r.toVersionNo))
  }

  private async loadEditable(actor: Subject, code: string, versionNo: number) {
    const { artifact, versions } = await this.reader.visible(actor, code)
    if (artifact.snapshot.type !== 'BSL') throw new DomainError('not-found', '기준선 없음')
    const version = versions.find((v) => v.versionNo === versionNo)
    if (!version) throw new DomainError('not-found', '버전 없음')
    const area = artifact.snapshot.architectArea
    if (
      !area ||
      artifact.snapshot.lifecycle !== 'active' ||
      !canEditAreaDocument(actor, area, artifact.snapshot.divisionCodes)
    )
      throw new DomainError('forbidden', '기준선 편집 권한 없음')
    if (!EDITABLE.has(version.status) || version.approvedAt)
      throw new DomainError('conflict', '작성 중·반려 버전만 고칠 수 있음')
    return { artifact, version }
  }
}
