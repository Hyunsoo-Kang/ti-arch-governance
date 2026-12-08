import { Inject, Injectable } from '@nestjs/common'
import {
  type ArchitectArea,
  areasOf,
  canEditAreaDocument,
  forbiddenScopeChanges,
  type Subject,
} from '../../../shared/authz/index.js'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { lockOf } from '../../../shared/http/if-match.js'
import { checkScope, scopeClients } from '../../../shared/scope/document-scope.js'
import { AuditRecorder } from '../../audit/index.js'
import {
  ArtifactKernel,
  ArtifactReader,
  ArtifactSources,
  formatCitation,
  isEditableVersion,
  syncDivisions,
} from '../../artifacts/index.js'
import { insideArea, REVIEW_REPOSITORY, type ReviewRepository } from '../../reviews/index.js'
import {
  BASELINE_SCHEMA,
  type BaselineBody,
  type BaselineScope,
  checkName,
  checkOverview,
  checkReplacements,
  emptyBody,
  type ItemInput,
  ITEMS_MAX,
  parseBody,
  scopeDivisions,
  summaryOf,
} from '../domain/baseline-body.js'
import { assignNumbers } from '../domain/item-numbering.js'
import { BaselineItemChecks } from './baseline-item-checks.js'
import { BaselineReferences } from './baseline-references.js'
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

interface ComposedBody {
  body: BaselineBody
  nextItemNo: { before: number; after: number }
}

/** 기준선 작성·저장·개정(US1·US5). 커널 공개 API만 쓰고 항목 행은 같은 트랜잭션에서 맞춘다. */
@Injectable()
export class BaselineWriter {
  constructor(
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(BaselineItemChecks) private readonly itemChecks: BaselineItemChecks,
    @Inject(BaselineReferences) private readonly references: BaselineReferences,
    @Inject(BASELINE_REPOSITORY) private readonly baselines: BaselineRepository,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
    @Inject(ArtifactSources) private readonly sources: ArtifactSources,
  ) {}

  async create(actor: Subject, input: CreateBaselineInput): Promise<{ code: string }> {
    if (!areasOf(actor).includes(input.area))
      throw new DomainError('forbidden', `${input.area} 기준선 작성 권한 없음`)
    const scope = checkScope(input.scope)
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
        await this.kernel.setClients(actor, code, scopeClients(scope))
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
  /**
   * 승인된 기준선의 항목·개요로 새 초안을 만든다(053 "이 내용으로 새 초안"). 범위는 새로 고르고 출처를 남긴다.
   * 근거 원칙·기반 기준선은 범위 규칙이 달라질 수 있어 옮기지 않는다 — 사전 검사가 다시 묻는다
   */
  async copy(actor: Subject, sourceCode: string, scope: BaselineScope): Promise<{ code: string }> {
    const { artifact } = await this.reader.visible(actor, sourceCode)
    const approved = artifact.approved
    const area = artifact.snapshot.architectArea
    if (artifact.snapshot.type !== 'BSL' || !area) throw new DomainError('not-found', '기준선 없음')
    if (!approved) throw new DomainError('conflict', '승인된 판이 있어야 복사할 수 있습니다')
    if (!areasOf(actor).includes(area)) throw new DomainError('forbidden', `${area} 기준선 작성 권한 없음`)
    const checked = checkScope(scope)
    const divisions = scopeDivisions(checked)
    if (forbiddenScopeChanges(actor, area, [], divisions).length > 0)
      throw new DomainError('forbidden', '권한 없는 사업부문')
    const body: BaselineBody = { ...parseBody(approved.body), scope: checked }
    return insideArea('BSL', () =>
      this.db.transaction(async () => {
        const { code } = await this.kernel.create(actor, {
          type: 'BSL',
          architectArea: area,
          divisionCodes: divisions,
          title: approved.title,
          summary: summaryOf(body.overview),
          body,
          bodySchema: BASELINE_SCHEMA,
        })
        const created = await this.reader.visible(actor, code)
        await this.baselines.create(created.artifact.snapshot.id)
        await this.kernel.setClients(actor, code, scopeClients(checked))
        await this.reviews.addEditor(created.artifact.latest.id, actor.userId)
        await this.sources.link(code, { code: sourceCode, versionNo: approved.versionNo })
        await this.audit.record({
          action: 'baseline.created',
          targetType: 'artifact',
          targetId: code,
          after: { area, scope: checked, copiedFrom: `${sourceCode}@v${approved.versionNo}` },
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
        const { artifact, version, area } = await this.loadEditable(actor, code, versionNo)
        if (version.lock !== lock) throw new DomainError('conflict', '다른 변경이 먼저 저장됨')
        const { body, nextItemNo } = await this.compose(actor, area, artifact, version, change)
        await this.writeDraft(actor, { code, versionNo }, version, lock, change.name, body)
        await this.baselines.replaceItems(version.id, body.items)
        if (nextItemNo.after !== nextItemNo.before)
          await this.baselines.setNextItemNo(artifact.snapshot.id, nextItemNo.after)
        await this.references.syncGrounds(actor, { code, versionNo }, version.id, body.scope, change.grounds)
        await this.references.syncBase(
          actor,
          artifact,
          { code, versionNo },
          version.id,
          body.scope,
          change.base,
        )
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
        const result = await this.kernel.revise(actor, code)
        if (!result.created) return result
        const { artifact: next } = await this.reader.visible(actor, code)
        const draft = next.latest
        await this.baselines.replaceItems(draft.id, parseBody(draft.body).items)
        await this.references.copyToDraft(actor, { code, versionNo: draft.versionNo }, result.basedOn)
        await this.reviews.addEditor(draft.id, actor.userId)
        await this.syncDivisions(actor, code)
        return result
      }),
    )
  }

  syncDivisions(actor: Subject, code: string): Promise<void> {
    return syncDivisions(this.reader, this.kernel, actor, code, (body) => parseBody(body).scope)
  }

  private async compose(
    actor: Subject,
    area: ArchitectArea,
    artifact: Artifact,
    version: Version,
    change: BaselineDraftChange,
  ): Promise<ComposedBody> {
    const current = parseBody(version.body)
    const scope = checkScope(change.scope)
    if (forbiddenScopeChanges(actor, area, scopeDivisions(current.scope), scopeDivisions(scope)).length > 0)
      throw new DomainError('forbidden', '권한 없는 사업부문')
    if (change.items.length > ITEMS_MAX) throw invalidField('items', `기준 항목은 ${ITEMS_MAX}개까지입니다`)
    const items = await this.itemChecks.check(change.items, current)
    const row = await this.baselines.baseline(artifact.snapshot.id)
    if (!row) throw new DomainError('not-found', '기준선 없음')
    const numbered = assignNumbers(items, new Set(current.items.map((i) => i.no)), row.nextItemNo)
    checkReplacements(numbered.items)
    return {
      body: { overview: checkOverview(change.overview), scope, items: numbered.items },
      nextItemNo: { before: row.nextItemNo, after: numbered.nextNo },
    }
  }

  /** 반려 버전은 작성 중으로 되돌린 뒤 저장한다(전이로 잠금 번호가 하나 오른다). */
  private async writeDraft(
    actor: Subject,
    target: { code: string; versionNo: number },
    version: Version,
    lock: number,
    name: string,
    body: BaselineBody,
  ): Promise<void> {
    await this.kernel.editDraft(
      actor,
      target.code,
      target.versionNo,
      lock,
      { title: checkName(name), summary: summaryOf(body.overview), body },
      { quiet: true },
    )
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
    if (!isEditableVersion(version)) throw new DomainError('conflict', '작성 중·반려 버전만 고칠 수 있음')
    return { artifact, version, area }
  }
}
