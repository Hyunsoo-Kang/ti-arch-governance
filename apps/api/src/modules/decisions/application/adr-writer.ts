import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea, Subject } from '../../../shared/authz/index.js'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { lockOf } from '../../../shared/http/if-match.js'
import { checkScope, scopeClients } from '../../../shared/scope/document-scope.js'
import { AuditRecorder } from '../../audit/index.js'
import {
  ArtifactKernel,
  ArtifactProjects,
  ArtifactReader,
  ArtifactSources,
  formatCitation,
  syncDivisions,
} from '../../artifacts/index.js'
import { insideArea, REVIEW_REPOSITORY, type ReviewRepository } from '../../reviews/index.js'
import {
  ADR_SCHEMA,
  type AdrBody,
  type AdrScope,
  checkLines,
  checkOption,
  checkText,
  checkTitle,
  type Consequences,
  emptyBody,
  LIMITS,
  type OptionInput,
  OPTIONS_MAX,
  parseBody,
  scopeDivisions,
  summaryOf,
} from '../domain/adr-body.js'
import { checkDecisionLock } from '../domain/decision-lock.js'
import { assignOptionNumbers, resolveDecisionKey } from '../domain/option-numbering.js'
import { isAdrArchitect } from './adr-access.js'
import { type AdrArtifact, AdrLoader, type AdrVersion } from './adr-loader.js'
import { AdrProposals } from './adr-proposals.js'
import { AdrReferences } from './adr-references.js'
import { checkCreator, checkScopeChange } from './adr-scope.js'
import { AdrSelections } from './adr-selections.js'
import { ADR_REPOSITORY, type AdrRepository } from './adr.repository.js'

export interface CreateAdrInput {
  area: ArchitectArea
  title: string
  scope: AdrScope
  /** 프로젝트 `{부문}/{코드}` */
  projectCode?: string
}

export interface AdrDraftChange {
  title: string
  scope: AdrScope
  context: string
  drivers: string[]
  options: OptionInput[]
  decision: { optionKey: string; rationale: string } | null
  consequences: Consequences
  technologyIds: string[]
  systemIds: string[]
  /** "PRN-TA-0002@v1" 또는 "BSL-TA-0003@v2 #7" */
  grounds: string[]
  /** 대체할 ADR 코드 */
  supersedes: string[]
}

interface ComposedBody {
  body: AdrBody
  nextOptionNo: { before: number; after: number }
}

/** ADR 작성·저장·개정·대체 초안(US1·US4). 커널 공개 API만 쓰고 조회용 행은 같은 트랜잭션에서 맞춘다. */
@Injectable()
export class AdrWriter {
  constructor(
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(AdrLoader) private readonly loader: AdrLoader,
    @Inject(AdrReferences) private readonly references: AdrReferences,
    @Inject(AdrSelections) private readonly selections: AdrSelections,
    @Inject(AdrProposals) private readonly proposals: AdrProposals,
    @Inject(ADR_REPOSITORY) private readonly adrs: AdrRepository,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
    @Inject(ArtifactProjects) private readonly projects: ArtifactProjects,
    @Inject(ArtifactSources) private readonly sources: ArtifactSources,
  ) {}

  async create(actor: Subject, input: CreateAdrInput): Promise<{ code: string; proposal: boolean }> {
    const scope = checkScope(input.scope)
    const divisions = scopeDivisions(scope)
    const architect = checkCreator(actor, input.area, divisions)
    const title = checkTitle(input.title)
    const body = emptyBody(scope)
    return insideArea('ADR', () =>
      this.db.transaction(async () => {
        const { code } = await this.kernel.create(actor, {
          type: 'ADR',
          architectArea: null,
          divisionCodes: divisions,
          title,
          summary: summaryOf(body),
          body,
          bodySchema: ADR_SCHEMA,
        })
        const { artifact } = await this.reader.visible(actor, code)
        await this.adrs.create(artifact.snapshot.id, input.area)
        await this.kernel.setClients(actor, code, scopeClients(scope))
        if (input.projectCode) await this.projects.assign(actor, code, input.projectCode)
        await this.reviews.addEditor(artifact.latest.id, actor.userId)
        await this.audit.record({
          action: 'adr.created',
          targetType: 'artifact',
          targetId: code,
          after: { area: input.area, scope, proposal: !architect },
        })
        if (!architect) await this.proposals.announce(code, artifact.snapshot.id, input.area, divisions)
        return { code, proposal: !architect }
      }),
    )
  }
  /**
   * 승인된 ADR 내용으로 새 초안을 만든다(053 "이 내용으로 새 초안"). 범위는 새로 고르고 출처를 남긴다.
   * 대상 시스템·프로젝트·근거·대체 관계는 원래 맥락의 것이라 옮기지 않는다
   */
  async copy(
    actor: Subject,
    sourceCode: string,
    scope: AdrScope,
  ): Promise<{ code: string; proposal: boolean }> {
    const { artifact } = await this.reader.visible(actor, sourceCode)
    const approved = artifact.approved
    if (artifact.snapshot.type !== 'ADR') throw new DomainError('not-found', 'ADR 없음')
    if (!approved) throw new DomainError('conflict', '승인된 판이 있어야 복사할 수 있습니다')
    const row = await this.adrs.adr(artifact.snapshot.id)
    if (!row) throw new DomainError('not-found', 'ADR 없음')
    const checked = checkScope(scope)
    const divisions = scopeDivisions(checked)
    const architect = checkCreator(actor, row.architectArea, divisions)
    const body: AdrBody = { ...parseBody(approved.body), scope: checked, systemIds: [] }
    return insideArea('ADR', () =>
      this.db.transaction(async () => {
        const { code } = await this.kernel.create(actor, {
          type: 'ADR',
          architectArea: null,
          divisionCodes: divisions,
          title: approved.title,
          summary: summaryOf(body),
          body,
          bodySchema: ADR_SCHEMA,
        })
        const created = await this.reader.visible(actor, code)
        await this.adrs.create(created.artifact.snapshot.id, row.architectArea)
        await this.adrs.setNextOptionNo(created.artifact.snapshot.id, row.nextOptionNo)
        await this.adrs.replaceRows(created.artifact.latest.id, body.technologyIds, [])
        await this.kernel.setClients(actor, code, scopeClients(checked))
        await this.reviews.addEditor(created.artifact.latest.id, actor.userId)
        await this.sources.link(code, { code: sourceCode, versionNo: approved.versionNo })
        await this.audit.record({
          action: 'adr.created',
          targetType: 'artifact',
          targetId: code,
          after: {
            area: row.architectArea,
            scope: checked,
            proposal: !architect,
            copiedFrom: `${sourceCode}@v${approved.versionNo}`,
          },
        })
        if (!architect)
          await this.proposals.announce(code, created.artifact.snapshot.id, row.architectArea, divisions)
        return { code, proposal: !architect }
      }),
    )
  }

  async saveDraft(
    actor: Subject,
    code: string,
    versionNo: number,
    ifMatch: string | undefined,
    change: AdrDraftChange,
  ): Promise<void> {
    const lock = lockOf(ifMatch)
    await insideArea('ADR', () =>
      this.db.transaction(async () => {
        const { artifact, version, area } = await this.loader.loadEditable(actor, code, versionNo)
        if (version.lock !== lock) throw new DomainError('conflict', '다른 변경이 먼저 저장됨')
        const composed = await this.compose(actor, area, artifact, version, change)
        const approved = artifact.approved
        if (approved && approved.versionNo < versionNo)
          checkDecisionLock(parseBody(approved.body), composed.body)
        await this.writeDraft(actor, { code, versionNo }, version, lock, change.title, composed.body)
        await this.adrs.replaceRows(version.id, composed.body.technologyIds, composed.body.systemIds)
        if (composed.nextOptionNo.after !== composed.nextOptionNo.before)
          await this.adrs.setNextOptionNo(artifact.snapshot.id, composed.nextOptionNo.after)
        await this.references.syncGrounds(actor, { code, versionNo }, version, change.grounds)
        await this.references.syncSupersedes(actor, { code, versionNo }, version, change.supersedes)
        if (await this.reviews.addEditor(version.id, actor.userId))
          await this.audit.record({
            action: 'adr.draft_edited',
            targetType: 'artifact',
            targetId: code,
            after: { citation: formatCitation(code, versionNo) },
          })
        await this.syncDivisions(actor, code)
      }),
    )
  }

  /** 개정 초안(직전 승인본 복사). 근거·대체·조회용 행도 옮긴다(FR-014). */
  async revise(actor: Subject, code: string): Promise<{ versionNo: number; created: boolean }> {
    return insideArea('ADR', () =>
      this.db.transaction(async () => {
        const { artifact } = await this.reader.visible(actor, code)
        const area = await this.loader.areaOf(artifact)
        if (!isAdrArchitect(actor, area, artifact.snapshot.divisionCodes))
          throw new DomainError('forbidden', 'ADR 편집 권한 없음')
        const result = await this.kernel.revise(actor, code)
        if (!result.created) return result
        const { artifact: next } = await this.reader.visible(actor, code)
        const draft = next.latest
        const body = parseBody(draft.body)
        await this.adrs.replaceRows(draft.id, body.technologyIds, body.systemIds)
        await this.references.copyToDraft(actor, code, result.basedOn, draft)
        await this.reviews.addEditor(draft.id, actor.userId)
        await this.syncDivisions(actor, code)
        return result
      }),
    )
  }

  /**
   * 이 ADR을 대체하는 새 ADR 초안(FR-014·FR-015, research D13): 직전 승인본 내용을 복사하고 대체할 ADR로 지정한다.
   * 근거는 아직 현재 승인 버전인 것만 옮긴다.
   */
  supersedeDraft(actor: Subject, code: string): Promise<{ code: string }> {
    // 새 ADR 생성과 초안 채우기는 한 트랜잭션 — 근거·대체 검사가 실패해도 빈 ADR이 남아 번호만 소모되지 않게
    return insideArea('ADR', () =>
      this.db.transaction(async () => {
        const { artifact } = await this.reader.visible(actor, code)
        const approved = artifact.approved
        if (artifact.snapshot.type !== 'ADR' || !approved || artifact.snapshot.lifecycle !== 'active')
          throw new DomainError('conflict', '승인된 ADR만 대체할 수 있음')
        const area = await this.loader.areaOf(artifact)
        const body = parseBody(approved.body)
        const created = await this.create(actor, { area, title: approved.title, scope: body.scope })
        // 근거 입력은 원칙 버전 인용과 기준선 항목 인용이다(기준선 버전 인용 자체는 빼고 항목 인용만)
        const grounds = (await this.references.groundCitations(approved.id)).filter(
          (g) => g.includes(' #') || g.startsWith('PRN-'),
        )
        const { artifact: next } = await this.reader.visible(actor, created.code)
        await this.saveDraft(actor, created.code, 1, `"${next.latest.lock}"`, {
          ...copyOf(approved.title, body),
          grounds: await this.references.currentGrounds(actor, grounds),
          supersedes: [code],
        })
        return { code: created.code }
      }),
    )
  }

  syncDivisions(actor: Subject, code: string): Promise<void> {
    return syncDivisions(this.reader, this.kernel, actor, code, (body) => parseBody(body).scope)
  }

  /** 검토 요청 시 예외 사유와 그 시점 어긋남 스냅숏을 본문에 남긴다(FR-008, data-model adr@1.exception). */
  async recordException(
    actor: Subject,
    code: string,
    versionNo: number,
    exception: AdrBody['exception'],
  ): Promise<void> {
    const { version } = await this.loader.loadEditable(actor, code, versionNo)
    const body = parseBody(version.body)
    if (JSON.stringify(body.exception) === JSON.stringify(exception)) return
    await this.kernel.editDraft(
      actor,
      code,
      versionNo,
      version.lock,
      { body: { ...body, exception } },
      { quiet: true },
    )
    if (exception)
      await this.audit.record({
        action: 'adr.exception_recorded',
        targetType: 'artifact',
        targetId: code,
        after: {
          citation: formatCitation(code, versionNo),
          reason: exception.reason,
          conflicts: exception.conflicts.map((c) => c.citation),
        },
      })
  }

  /** 입력을 검사해 저장할 본문을 만든다. 새 대안에는 다음 번호를 매긴다. */
  private async compose(
    actor: Subject,
    area: ArchitectArea,
    artifact: AdrArtifact,
    version: AdrVersion,
    change: AdrDraftChange,
  ): Promise<ComposedBody> {
    const current = parseBody(version.body)
    const scope = checkScope(change.scope)
    checkScopeChange(
      actor,
      area,
      artifact.snapshot.divisionCodes,
      scopeDivisions(current.scope),
      scopeDivisions(scope),
    )
    if (change.options.length > OPTIONS_MAX)
      throw invalidField('options', `대안은 ${OPTIONS_MAX}개까지입니다`)
    const row = await this.adrs.adr(artifact.snapshot.id)
    if (!row) throw new DomainError('not-found', 'ADR 없음')
    const numbered = assignOptionNumbers(
      change.options.map((o, i) => checkOption(o, i)),
      new Set(current.options.map((o) => o.no)),
      row.nextOptionNo,
    )
    const decision = change.decision
      ? {
          optionNo: resolveDecisionKey(change.decision.optionKey, numbered.options, change.options),
          rationale: checkText(change.decision.rationale, 'decision.rationale', LIMITS.RATIONALE_MAX),
        }
      : null
    const body: AdrBody = {
      scope,
      context: checkText(change.context, 'context', LIMITS.CONTEXT_MAX),
      drivers: checkLines(change.drivers, 'drivers'),
      options: numbered.options,
      decision,
      consequences: {
        positive: checkLines(change.consequences.positive, 'consequences.positive'),
        negative: checkLines(change.consequences.negative, 'consequences.negative'),
        risks: checkLines(change.consequences.risks, 'consequences.risks'),
      },
      technologyIds: await this.selections.technologyIds(change.technologyIds, current.technologyIds),
      systemIds: await this.selections.systemIds(change.systemIds, current.systemIds),
      exception: current.exception,
    }
    return { body, nextOptionNo: { before: row.nextOptionNo, after: numbered.nextNo } }
  }

  /** 반려 버전은 작성 중으로 되돌린 뒤 저장한다(전이로 잠금 번호가 하나 오른다). */
  private async writeDraft(
    actor: Subject,
    target: { code: string; versionNo: number },
    version: AdrVersion,
    lock: number,
    title: string,
    body: AdrBody,
  ): Promise<void> {
    await this.kernel.editDraft(
      actor,
      target.code,
      target.versionNo,
      lock,
      { title: checkTitle(title), summary: summaryOf(body), body },
      { quiet: true },
    )
  }
}

function copyOf(title: string, body: AdrBody): Omit<AdrDraftChange, 'grounds' | 'supersedes'> {
  const decisionIndex = body.options.findIndex((o) => o.no === body.decision?.optionNo)
  return {
    title,
    scope: body.scope,
    context: body.context,
    drivers: body.drivers,
    options: body.options.map(({ no: _no, ...rest }) => rest),
    decision:
      body.decision && decisionIndex >= 0
        ? { optionKey: `index:${decisionIndex}`, rationale: body.decision.rationale }
        : null,
    consequences: body.consequences,
    technologyIds: body.technologyIds,
    systemIds: body.systemIds,
  }
}
