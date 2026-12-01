import { Inject, Injectable } from '@nestjs/common'
import {
  type ArchitectArea,
  areasOf,
  authorize,
  type DivisionCode,
  forbiddenScopeChanges,
  type Subject,
} from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import {
  ArtifactKernel,
  ArtifactReader,
  formatCitation,
  parseCitation,
  ArtifactProjects,
} from '../../artifacts/index.js'
import { BaselineConformance } from '../../baselines/index.js'
import { InboxService } from '../../inbox/index.js'
import { insideArea, REVIEW_REPOSITORY, type ReviewRepository } from '../../reviews/index.js'
import { SystemService, TechnologyService } from '../../taxonomy/index.js'
import { ArchitectDirectory } from '../../users/index.js'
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
  scopeSchema,
  summaryOf,
  SYSTEMS_MAX,
  TECHNOLOGIES_MAX,
} from '../domain/adr-body.js'
import { checkDecisionLock } from '../domain/decision-lock.js'
import { assignOptionNumbers, resolveDecisionKey } from '../domain/option-numbering.js'
import { checkSupersedes } from '../domain/supersede.js'
import { canEditAdr, isAdrArchitect, isProposer } from './adr-access.js'
import { ADR_REPOSITORY, type AdrRepository } from './adr.repository.js'

export const ADR_PROPOSAL_WAITING = 'adr_proposal_waiting'

export interface CreateAdrInput {
  area: ArchitectArea
  title: string
  scope: AdrScope
  /** 007 프로젝트 `{부문}/{코드}` */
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

type Loaded = Awaited<ReturnType<ArtifactReader['visible']>>
type Artifact = Loaded['artifact']
type Version = Loaded['versions'][number]

const EDITABLE = new Set(['draft', 'rejected'])
const OPEN = new Set(['draft', 'rejected', 'in_review'])
const GROUNDS_MAX = 30
const GROUND = /^(\S+@v[1-9]\d*)(?: #([1-9]\d*))?$/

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

/** ADR 작성·제안·저장·개정·넘겨받기(US1·US4). 커널 공개 API만 쓰고 조회용 행은 같은 트랜잭션에서 맞춘다. */
@Injectable()
export class AdrWriter {
  constructor(
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(TechnologyService) private readonly technologies: TechnologyService,
    @Inject(SystemService) private readonly systems: SystemService,
    @Inject(BaselineConformance) private readonly conformance: BaselineConformance,
    @Inject(ArchitectDirectory) private readonly architects: ArchitectDirectory,
    @Inject(ADR_REPOSITORY) private readonly adrs: AdrRepository,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(InboxService) private readonly inbox: InboxService,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
    @Inject(ArtifactProjects) private readonly projects: ArtifactProjects,
  ) {}

  /** 아키텍트는 자기 영역·범위로, 공통개발·수행팀은 자기 부문에 제안으로 만든다(FR-001, ADR-0021). */
  async create(actor: Subject, input: CreateAdrInput): Promise<{ code: string; proposal: boolean }> {
    const scope = this.checkScope(input.scope)
    const divisions = scopeDivisions(scope)
    const architect = areasOf(actor).includes(input.area)
    if (architect) {
      if (forbiddenScopeChanges(actor, input.area, [], divisions).length > 0)
        throw new DomainError('forbidden', '권한 없는 사업부문')
    } else if (!isProposer(actor)) throw new DomainError('forbidden', 'ADR 작성 권한 없음')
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
        if (input.projectCode) await this.projects.assign(actor, code, input.projectCode)
        await this.reviews.addEditor(artifact.latest.id, actor.userId)
        await this.audit.record({
          action: 'adr.created',
          targetType: 'artifact',
          targetId: code,
          after: { area: input.area, scope, proposal: !architect },
        })
        if (!architect) await this.announceProposal(code, artifact.snapshot.id, input.area, divisions)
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
        const { artifact, version, area } = await this.loadEditable(actor, code, versionNo)
        if (version.lock !== lock) throw new DomainError('conflict', '다른 변경이 먼저 저장됨')
        const current = parseBody(version.body)
        const scope = this.checkScope(change.scope)
        this.checkScopeChange(actor, area, artifact, scopeDivisions(current.scope), scopeDivisions(scope))
        if (change.options.length > OPTIONS_MAX) throw invalid('options', `대안은 ${OPTIONS_MAX}개까지입니다`)
        const row = await this.adrs.adr(artifact.snapshot.id)
        if (!row) throw new DomainError('not-found', 'ADR 없음')

        const shaped = change.options.map((o, i) => checkOption(o, i))
        const numbered = assignOptionNumbers(
          shaped,
          new Set(current.options.map((o) => o.no)),
          row.nextOptionNo,
        )
        const decision = change.decision
          ? {
              optionNo: resolveDecisionKey(change.decision.optionKey, numbered.options, change.options),
              rationale: checkText(change.decision.rationale, 'decision.rationale', LIMITS.RATIONALE_MAX),
            }
          : null
        const next: AdrBody = {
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
          technologyIds: await this.checkTechnologies(change.technologyIds, current.technologyIds),
          systemIds: await this.checkSystems(change.systemIds, current.systemIds),
          exception: current.exception,
        }
        const approved = artifact.approved
        if (approved && approved.versionNo < versionNo) checkDecisionLock(parseBody(approved.body), next)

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
          { title: checkTitle(change.title), summary: summaryOf(next), body: next },
          { quiet: true },
        )
        await this.adrs.replaceRows(version.id, next.technologyIds, next.systemIds)
        if (numbered.nextNo !== row.nextOptionNo)
          await this.adrs.setNextOptionNo(artifact.snapshot.id, numbered.nextNo)
        await this.syncGrounds(actor, code, versionNo, version, change.grounds)
        await this.syncSupersedes(actor, code, versionNo, version, change.supersedes)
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
        const area = await this.areaOf(artifact)
        if (!isAdrArchitect(actor, area, artifact.snapshot.divisionCodes))
          throw new DomainError('forbidden', 'ADR 편집 권한 없음')
        const approved = artifact.approved
        if (!approved || artifact.snapshot.lifecycle !== 'active')
          throw new DomainError('conflict', '승인된 버전이 있어야 개정할 수 있음')
        const result = await this.kernel.revise(actor, code)
        if (!result.created) return result
        const { artifact: next } = await this.reader.visible(actor, code)
        const draft = next.latest
        const body = parseBody(draft.body)
        await this.adrs.replaceRows(draft.id, body.technologyIds, body.systemIds)
        await this.copyReferences(actor, code, approved.id, draft)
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
  async supersedeDraft(actor: Subject, code: string): Promise<{ code: string }> {
    const { artifact } = await this.reader.visible(actor, code)
    const approved = artifact.approved
    if (artifact.snapshot.type !== 'ADR' || !approved || artifact.snapshot.lifecycle !== 'active')
      throw new DomainError('conflict', '승인된 ADR만 대체할 수 있음')
    const area = await this.areaOf(artifact)
    const body = parseBody(approved.body)
    const created = await this.create(actor, { area, title: approved.title, scope: body.scope })
    // 근거 입력은 원칙 버전 인용과 기준선 항목 인용이다(기준선 버전 인용 자체는 빼고 항목 인용만)
    const grounds = (await this.groundCitations(approved.id)).filter(
      (g) => g.includes(' #') || g.startsWith('PRN-'),
    )
    const { artifact: next } = await this.reader.visible(actor, created.code)
    const decisionIndex = body.options.findIndex((o) => o.no === body.decision?.optionNo)
    await this.saveDraft(actor, created.code, 1, `"${next.latest.lock}"`, {
      title: approved.title,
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
      grounds: await this.currentGrounds(actor, grounds),
      supersedes: [code],
    })
    return { code: created.code }
  }

  /** 아직 현재 승인 버전인 근거만(대체·폐기된 근거는 새 ADR에 옮기지 않음) */
  private async currentGrounds(actor: Subject, citations: readonly string[]): Promise<string[]> {
    const result: string[] = []
    for (const ground of citations) {
      const base = ground.split(' #')[0] ?? ground
      const parsed = parseCitation(base)
      if (!parsed) continue
      const target = await this.reader.visible(actor, parsed.code).catch(() => null)
      if (
        target?.artifact.approved?.versionNo === parsed.versionNo &&
        target.artifact.snapshot.lifecycle === 'active'
      )
        result.push(ground)
    }
    return result
  }

  /** 제안 넘겨받기: 같은 범위·영역 아키텍트가 담당자가 된다. 제안 작성자는 편집자로 남는다(FR-001·FR-001a). */
  async takeover(actor: Subject, code: string): Promise<void> {
    await insideArea('ADR', () =>
      this.db.transaction(async () => {
        const { artifact } = await this.reader.visible(actor, code)
        if (artifact.snapshot.type !== 'ADR' || artifact.snapshot.lifecycle !== 'active')
          throw new DomainError('not-found', 'ADR 없음')
        const area = await this.areaOf(artifact)
        if (!isAdrArchitect(actor, area, artifact.snapshot.divisionCodes))
          throw new DomainError('forbidden', '이 ADR을 넘겨받을 권한 없음')
        if (await this.ownerIsArchitect(artifact, area))
          throw new DomainError('conflict', '이미 아키텍트가 담당자임')
        const proposerId = artifact.snapshot.ownerId
        await this.kernel.transferOwner(actor, code, actor.userId)
        await this.reviews.addEditor(artifact.latest.id, proposerId)
        await this.inbox.completeWorkItems({
          kind: ADR_PROPOSAL_WAITING,
          sourceArtifactId: artifact.snapshot.id,
        })
        await this.inbox.notify({
          recipientId: proposerId,
          kind: ADR_PROPOSAL_WAITING,
          title: `${code} 제안을 아키텍트가 넘겨받았습니다`,
          link: `/adrs/${code}`,
        })
      }),
    )
  }

  /** 제안 돌려보내기: 사유와 함께 제안 초안을 폐기하고 작성자에게 알린다(FR-001a). */
  async returnProposal(actor: Subject, code: string, reason: string): Promise<void> {
    const trimmed = reason.trim()
    if (trimmed.length < 10) throw invalid('reason', '사유를 10자 이상 적어 주세요')
    await insideArea('ADR', () =>
      this.db.transaction(async () => {
        const { artifact } = await this.reader.visible(actor, code)
        if (artifact.snapshot.type !== 'ADR' || artifact.snapshot.lifecycle !== 'active' || artifact.approved)
          throw new DomainError('not-found', 'ADR 없음')
        const area = await this.areaOf(artifact)
        if (!isAdrArchitect(actor, area, artifact.snapshot.divisionCodes))
          throw new DomainError('forbidden', '이 제안을 돌려보낼 권한 없음')
        if (await this.ownerIsArchitect(artifact, area))
          throw new DomainError('conflict', '이미 아키텍트가 담당자임')
        await this.kernel.deprecate(actor, code, `제안 돌려보냄: ${trimmed}`)
        await this.inbox.completeWorkItems({
          kind: ADR_PROPOSAL_WAITING,
          sourceArtifactId: artifact.snapshot.id,
        })
        await this.inbox.notify({
          recipientId: artifact.snapshot.ownerId,
          kind: ADR_PROPOSAL_WAITING,
          title: `${code} 제안이 돌려보내졌습니다: ${trimmed.slice(0, 80)}`,
          link: `/adrs/${code}`,
        })
        await this.audit.record({
          action: 'adr.proposal_returned',
          targetType: 'artifact',
          targetId: code,
          after: { reason: trimmed },
        })
      }),
    )
  }

  /** 산출물 부문 = 승인본 범위 ∪ 열린 초안 범위(원칙·기준선과 같음). */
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

  /** 검토 요청 시 예외 사유와 그 시점 어긋남 스냅숏을 본문에 남긴다(FR-008, data-model adr@1.exception). */
  async recordException(
    actor: Subject,
    code: string,
    versionNo: number,
    exception: AdrBody['exception'],
  ): Promise<void> {
    const { version } = await this.loadEditable(actor, code, versionNo)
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

  async areaOf(artifact: Artifact): Promise<ArchitectArea> {
    const row = await this.adrs.adr(artifact.snapshot.id)
    if (!row) throw new DomainError('not-found', 'ADR 없음')
    return row.architectArea
  }

  /** 담당자가 그 영역·범위 아키텍트인가(아니면 제안) */
  async ownerIsArchitect(artifact: Artifact, area: ArchitectArea): Promise<boolean> {
    const owners = await this.architects.architects(area, artifact.snapshot.divisionCodes)
    return owners.some((a) => a.userId === artifact.snapshot.ownerId)
  }

  private async announceProposal(
    code: string,
    artifactId: string,
    area: ArchitectArea,
    divisions: readonly DivisionCode[],
  ): Promise<void> {
    for (const architect of await this.architects.architects(area, divisions))
      await this.inbox.assign({
        assigneeId: architect.userId,
        kind: ADR_PROPOSAL_WAITING,
        sourceArtifactId: artifactId,
        reason: 'ADR 제안 넘겨받기 대기',
        title: `${code} ADR 제안을 넘겨받아 검토를 진행해 주세요`,
        link: `/adrs/${code}`,
      })
  }

  private checkScope(scope: AdrScope): AdrScope {
    const parsed = scopeSchema.safeParse(scope)
    if (!parsed.success) throw invalid('scope', '적용 범위는 전사 공통 또는 사업부문 1개 이상입니다')
    const value = parsed.data
    return value.kind === 'divisions' ? { kind: 'divisions', codes: [...new Set(value.codes)].sort() } : value
  }

  private checkScopeChange(
    actor: Subject,
    area: ArchitectArea,
    artifact: Artifact,
    before: readonly DivisionCode[],
    after: readonly DivisionCode[],
  ): void {
    if (isAdrArchitect(actor, area, artifact.snapshot.divisionCodes)) {
      if (forbiddenScopeChanges(actor, area, before, after).length > 0)
        throw new DomainError('forbidden', '권한 없는 사업부문')
      return
    }
    // 제안자는 자기 작성 권한이 있는 부문으로만 범위를 바꾼다
    const added = after.filter((d) => !before.includes(d))
    const allowed = authorize(actor, 'artifact.write', {
      type: 'ADR',
      architectArea: null,
      divisionCodes: added.length > 0 ? added : after,
      authorId: actor.userId,
      ownerId: actor.userId,
      participantIds: [],
      approved: false,
    })
    if (added.length > 0 && !allowed) throw new DomainError('forbidden', '권한 없는 사업부문')
  }

  /** data-model adr@1.technologyIds: 병합 해석, 새로 고르는 사용 중지 기술은 거부, 중복 제거 */
  private async checkTechnologies(ids: readonly string[], before: readonly string[]): Promise<string[]> {
    const unique = [...new Set(ids)]
    if (unique.length > TECHNOLOGIES_MAX)
      throw invalid('technologyIds', `관련 기술은 ${TECHNOLOGIES_MAX}개까지입니다`)
    const resolved = await this.technologies.resolve(unique)
    const result: string[] = []
    unique.forEach((id, i) => {
      const tech = resolved.get(id)
      if (!tech) throw invalid(`technologyIds.${i}`, '기술 목록에 없는 기술입니다')
      if (!tech.active && !before.includes(id) && !before.includes(tech.id))
        throw invalid(`technologyIds.${i}`, '사용 중지된 기술은 새로 고를 수 없습니다')
      if (!result.includes(tech.id)) result.push(tech.id)
    })
    return result
  }

  /** data-model adr@1.systemIds: 병합 해석, 새로 고르는 사용 중지 시스템은 거부, 중복 제거 */
  private async checkSystems(ids: readonly string[], before: readonly string[]): Promise<string[]> {
    const unique = [...new Set(ids)]
    if (unique.length > SYSTEMS_MAX) throw invalid('systemIds', `대상 시스템은 ${SYSTEMS_MAX}개까지입니다`)
    const resolved = await this.systems.resolve(unique)
    const result: string[] = []
    unique.forEach((id, i) => {
      const system = resolved.get(id)
      if (!system) throw invalid(`systemIds.${i}`, '시스템 목록에 없는 시스템입니다')
      if (!system.active && !before.includes(id) && !before.includes(system.id))
        throw invalid(`systemIds.${i}`, '사용 중지된 시스템은 새로 고를 수 없습니다')
      if (!result.includes(system.id)) result.push(system.id)
    })
    return result
  }

  /**
   * 근거(FR-006): 원칙 버전 인용 또는 기준선 항목 인용. 커널 참조는 버전 단위로, 항목 번호는 모듈 행으로 둔다(research D6).
   * 새로 고르는 근거는 현재 승인된 활성 버전이어야 한다.
   */
  private async syncGrounds(
    actor: Subject,
    code: string,
    versionNo: number,
    version: Version,
    grounds: readonly string[],
  ): Promise<void> {
    const unique = [...new Set(grounds.map((g) => g.trim()))]
    if (unique.length > GROUNDS_MAX) throw invalid('grounds', `근거는 ${GROUNDS_MAX}개까지입니다`)
    const existing = new Set(await this.groundCitations(version.id))
    const items = new Map<string, number[]>()
    unique.forEach((ground, i) => {
      const match = GROUND.exec(ground)
      const parsed = match?.[1] ? parseCitation(match[1]) : null
      if (!match?.[1] || !parsed) throw invalid(`grounds.${i}`, '근거 인용 형식이 올바르지 않습니다')
      const isPrinciple = parsed.code.startsWith('PRN-')
      const isBaseline = parsed.code.startsWith('BSL-')
      if ((isPrinciple && match[2]) || (isBaseline && !match[2]) || (!isPrinciple && !isBaseline))
        throw invalid(`grounds.${i}`, '근거는 원칙 버전(PRN-…@vN) 또는 기준선 항목(BSL-…@vN #n)입니다')
      items.set(match[1], [...(items.get(match[1]) ?? []), ...(match[2] ? [Number(match[2])] : [])])
    })
    for (const [citation, nos] of items) {
      if (existing.has(citation) && nos.every((no) => existing.has(`${citation} #${no}`))) continue
      const parsed = parseCitation(citation)
      const target = parsed ? await this.reader.visible(actor, parsed.code).catch(() => null) : null
      const pinned = target?.artifact.approved
      if (
        !parsed ||
        !target ||
        !pinned ||
        pinned.versionNo !== parsed.versionNo ||
        target.artifact.snapshot.lifecycle !== 'active'
      )
        throw invalid('grounds', `${citation}은 현재 승인된 버전이 아닙니다`)
      for (const no of nos)
        if (!(await this.conformance.hasOwnItem(parsed.code, parsed.versionNo, no)))
          throw invalid('grounds', `${citation}에 #${no} 항목이 없습니다(상속 항목은 기반 기준선으로 인용)`)
    }
    await this.kernel.setReferences(actor, { code, versionNo }, 'grounds', [...items.keys()])
    const refs = await this.db.client.artifactReference.findMany({
      where: { fromVersionId: version.id, relation: 'grounds' },
      select: { id: true, toVersionNo: true, to: { select: { code: true } } },
    })
    const refOf = new Map(refs.map((r) => [formatCitation(r.to.code, r.toVersionNo), r.id]))
    await this.adrs.replaceGroundItems(
      version.id,
      [...items].flatMap(([citation, nos]) =>
        nos
          .map((itemNo) => ({ referenceId: refOf.get(citation) ?? '', itemNo }))
          .filter((r) => r.referenceId),
      ),
    )
  }

  /** 대체할 ADR(FR-015·FR-016): 승인본 버전으로 고정한 커널 supersedes 참조 */
  private async syncSupersedes(
    actor: Subject,
    code: string,
    versionNo: number,
    version: Version,
    codes: readonly string[],
  ): Promise<void> {
    const unique = [...new Set(codes.map((c) => c.trim()))]
    const existing = await this.db.client.artifactReference.findMany({
      where: { fromVersionId: version.id, relation: 'supersedes' },
      select: { toVersionNo: true, to: { select: { code: true } } },
    })
    const kept = new Map(existing.map((r) => [r.to.code, formatCitation(r.to.code, r.toVersionNo)]))
    const fresh = unique.filter((c) => !kept.has(c))
    const targets = await Promise.all(
      fresh.map(async (target) => {
        const loaded = await this.reader.visible(actor, target).catch(() => null)
        if (!loaded || loaded.artifact.snapshot.type !== 'ADR')
          throw invalid('supersedes', `${target}를 찾을 수 없습니다`)
        const row = await this.adrs.adr(loaded.artifact.snapshot.id)
        return {
          code: target,
          approved: Boolean(loaded.artifact.approved) && loaded.artifact.snapshot.lifecycle === 'active',
          superseded: Boolean(row?.supersededByArtifactId),
          citation: loaded.artifact.approved
            ? formatCitation(target, loaded.artifact.approved.versionNo)
            : '',
        }
      }),
    )
    const chain = await this.supersedeChain()
    checkSupersedes(
      code,
      [
        ...unique.filter((c) => kept.has(c)).map((c) => ({ code: c, approved: true, superseded: false })),
        ...targets,
      ],
      (c) => chain.get(c) ?? [],
    )
    await this.kernel.setReferences(actor, { code, versionNo }, 'supersedes', [
      ...unique.filter((c) => kept.has(c)).map((c) => kept.get(c) ?? ''),
      ...targets.map((t) => t.citation),
    ])
  }

  /** 대체 사슬: ADR 코드 → 그 ADR(어느 버전이든)이 대체 대상으로 가리킨 ADR 코드들 */
  async supersedeChain(): Promise<Map<string, string[]>> {
    const rows = await this.db.client.artifactReference.findMany({
      where: { relation: 'supersedes', to: { type: 'ADR' } },
      select: { to: { select: { code: true } }, from: { select: { artifact: { select: { code: true } } } } },
    })
    const chain = new Map<string, string[]>()
    for (const r of rows)
      chain.set(r.from.artifact.code, [...(chain.get(r.from.artifact.code) ?? []), r.to.code])
    return chain
  }

  private async copyReferences(
    actor: Subject,
    code: string,
    fromVersionId: string,
    draft: Version,
  ): Promise<void> {
    for (const relation of ['grounds', 'supersedes'] as const)
      for (const citation of await this.citationsOf(fromVersionId, relation))
        await this.kernel
          .addReference(actor, { code, versionNo: draft.versionNo }, citation, relation)
          .catch((error: unknown) => {
            if (!(error instanceof DomainError) || error.code !== 'invalid-reference') throw error
          })
    const fromItems = await this.adrs.groundItems([fromVersionId])
    if (fromItems.length === 0) return
    const fromRefs = await this.db.client.artifactReference.findMany({
      where: { id: { in: fromItems.map((i) => i.referenceId) } },
      select: { id: true, toVersionNo: true, to: { select: { code: true } } },
    })
    const toRefs = await this.db.client.artifactReference.findMany({
      where: { fromVersionId: draft.id, relation: 'grounds' },
      select: { id: true, toVersionNo: true, to: { select: { code: true } } },
    })
    const citationOf = new Map(fromRefs.map((r) => [r.id, formatCitation(r.to.code, r.toVersionNo)]))
    const refOf = new Map(toRefs.map((r) => [formatCitation(r.to.code, r.toVersionNo), r.id]))
    await this.adrs.replaceGroundItems(
      draft.id,
      fromItems.flatMap((i) => {
        const referenceId = refOf.get(citationOf.get(i.referenceId) ?? '')
        return referenceId ? [{ referenceId, itemNo: i.itemNo }] : []
      }),
    )
  }

  /** 근거 인용 목록: 버전 인용 + 항목 인용(`… #n`) */
  private async groundCitations(versionId: string): Promise<string[]> {
    const refs = await this.db.client.artifactReference.findMany({
      where: { fromVersionId: versionId, relation: 'grounds' },
      select: { id: true, toVersionNo: true, to: { select: { code: true } } },
    })
    const items = await this.adrs.groundItems([versionId])
    return refs.flatMap((r) => {
      const citation = formatCitation(r.to.code, r.toVersionNo)
      return [citation, ...items.filter((i) => i.referenceId === r.id).map((i) => `${citation} #${i.itemNo}`)]
    })
  }

  private async citationsOf(versionId: string, relation: 'grounds' | 'supersedes'): Promise<string[]> {
    const rows = await this.db.client.artifactReference.findMany({
      where: { fromVersionId: versionId, relation },
      select: { toVersionNo: true, to: { select: { code: true } } },
      orderBy: { createdAt: 'asc' },
    })
    return rows.map((r) => formatCitation(r.to.code, r.toVersionNo))
  }

  async loadEditable(actor: Subject, code: string, versionNo: number) {
    const { artifact, versions } = await this.reader.visible(actor, code)
    if (artifact.snapshot.type !== 'ADR') throw new DomainError('not-found', 'ADR 없음')
    const version = versions.find((v) => v.versionNo === versionNo)
    if (!version) throw new DomainError('not-found', '버전 없음')
    const area = await this.areaOf(artifact)
    if (artifact.snapshot.lifecycle !== 'active' || !canEditAdr(actor, area, artifact.snapshot))
      throw new DomainError('forbidden', 'ADR 편집 권한 없음')
    if (!EDITABLE.has(version.status) || version.approvedAt)
      throw new DomainError('conflict', '작성 중·반려 버전만 고칠 수 있음')
    return { artifact, version, area }
  }
}
