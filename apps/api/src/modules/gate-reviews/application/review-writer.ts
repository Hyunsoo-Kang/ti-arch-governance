import { createHash } from 'node:crypto'
import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AuditRecorder } from '../../audit/index.js'
import {
  ArtifactKernel,
  ArtifactProjects,
  ArtifactReader,
  formatCitation,
  isEditableVersion,
} from '../../artifacts/index.js'
import { insideArea, REVIEW_REPOSITORY, type ReviewRepository } from '../../reviews/index.js'
import { TechnologyService } from '../../taxonomy/index.js'
import {
  alignAnswers,
  type AnswerRow,
  checkBody,
  checkTitle,
  type Link,
  parseBody,
  REV_SCHEMA,
  type RevBody,
  summaryOf,
  TECHNOLOGIES_MAX,
} from '../domain/rev-body.js'
import type { GroundRef } from '../domain/templates.js'
import { canCreateReview, isDivisionArchitect } from './access.js'
import { Citations } from './citations.js'
import { type CycleInput, CyclesService } from './cycles.service.js'
import { GATE_REPOSITORY, type GateRepository } from './gate.repository.js'
import { REVIEW_STORE, type ReviewStore } from './review.store.js'

export interface CreateReviewInput {
  systemId: string
  gateId: string
  cycleId?: string | undefined
  newCycle?: CycleInput | undefined
  title?: string | undefined
  /** 프로젝트 `{부문}/{코드}` */
  projectCode?: string | undefined
}

export interface ReviewDraftChange {
  title: string
  summary: string
  technologyIds: string[]
  links: Link[]
  answers: AnswerRow[]
  grounds: GroundRef[]
}

type Loaded = Awaited<ReturnType<ArtifactReader['visible']>>
export type ReviewArtifact = Loaded['artifact']

const GROUNDS_MAX = 30

function lockOf(ifMatch: string | undefined): number {
  const lock = Number(ifMatch?.replaceAll('"', ''))
  if (!ifMatch || !Number.isInteger(lock)) throw invalidField('If-Match', 'If-Match 헤더가 필요합니다')
  return lock
}

/** 리뷰 작성·저장·재리뷰·폐기(US1·US6). 커널 공개 API만 쓰고 리뷰 행·근거 항목은 같은 트랜잭션에서 맞춘다 */
@Injectable()
export class ReviewWriter {
  constructor(
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(TechnologyService) private readonly technologies: TechnologyService,
    @Inject(GATE_REPOSITORY) private readonly gates: GateRepository,
    @Inject(REVIEW_STORE) private readonly store: ReviewStore,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(CyclesService) private readonly cycles: CyclesService,
    @Inject(Citations) private readonly citations: Citations,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
    @Inject(ArtifactProjects) private readonly projects: ArtifactProjects,
  ) {}

  /** 리뷰 초안(FR-006~FR-008): (회차, 게이트)당 하나, 게이트의 현재 템플릿을 고정한다 */
  async create(actor: Subject, input: CreateReviewInput): Promise<{ code: string }> {
    return insideArea('REV', () =>
      this.db.transaction(async () => {
        const system = await this.cycles.requireSystem(input.systemId)
        if (!canCreateReview(actor, system.divisionCode))
          throw new DomainError('forbidden', '이 시스템의 리뷰를 만들 권한 없음')
        if (!system.active) throw invalidField('systemId', '사용 중지된 시스템으로는 리뷰를 만들 수 없습니다')
        const gate = await this.gates.gate(input.gateId)
        if (!gate?.active) throw invalidField('gateId', '사용 중인 게이트를 골라 주세요')
        const cycle = await this.openCycleFor(actor, system, input)
        const existing = await this.store.existing(cycle.id, gate.id)
        if (existing)
          throw new DomainError('review-exists', `${existing}가 이미 있음`, { data: { code: existing } })
        const { checklist, line } = await this.latestTemplates(gate.id)
        const body: RevBody = {
          summary: '',
          technologyIds: [],
          links: [],
          templates: { checklistVersionId: checklist.id, approvalLineVersionId: line.id },
          answers: alignAnswers(
            [],
            checklist.items.map((i) => i.no),
          ),
          division: system.divisionCode,
        }
        const { code } = await this.kernel.create(actor, {
          type: 'REV',
          architectArea: null,
          divisionCodes: [system.divisionCode],
          title: checkTitle(input.title?.trim() || `${system.name} · ${gate.name}`),
          summary: summaryOf(body),
          body,
          bodySchema: REV_SCHEMA,
        })
        const { artifact } = await this.reader.visible(actor, code)
        await this.store.create({
          artifactId: artifact.snapshot.id,
          systemId: system.id,
          cycleId: cycle.id,
          gateId: gate.id,
        })
        if (input.projectCode) await this.projects.assign(actor, code, input.projectCode)
        await this.reviews.addEditor(artifact.latest.id, actor.userId)
        await this.audit.record({
          action: 'rev.created',
          targetType: 'artifact',
          targetId: code,
          after: {
            systemId: system.id,
            cycleId: cycle.id,
            gateId: gate.id,
            checklistVersionNo: checklist.versionNo,
            approvalLineVersionNo: line.versionNo,
          },
        })
        return { code }
      }),
    )
  }

  /** 초안 저장(자동 저장, FR-009~FR-012). 응답 규칙 위반은 막지 않고 사전 검사가 모아 보인다 */
  async saveDraft(
    actor: Subject,
    code: string,
    versionNo: number,
    ifMatch: string | undefined,
    change: ReviewDraftChange,
  ): Promise<void> {
    const lock = lockOf(ifMatch)
    await insideArea('REV', () =>
      this.db.transaction(async () => {
        const { version } = await this.loadEditable(actor, code, versionNo)
        if (version.lock !== lock) throw new DomainError('conflict', '다른 변경이 먼저 저장됨')
        const current = parseBody(version.body)
        const checklist = await this.gates.checklist(current.templates.checklistVersionId)
        if (!checklist) throw new DomainError('not-found', '체크리스트 없음')
        const next = checkBody(
          {
            ...current,
            summary: change.summary,
            technologyIds: await this.checkTechnologies(change.technologyIds, current.technologyIds),
            links: change.links,
            answers: change.answers,
          },
          checklist.items.map((i) => i.no),
        )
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
        await this.syncGrounds(actor, code, versionNo, version.id, change.grounds)
        if (await this.reviews.addEditor(version.id, actor.userId))
          await this.audit.record({
            action: 'rev.draft_edited',
            targetType: 'artifact',
            targetId: code,
            after: {
              citation: formatCitation(code, versionNo),
              bodyHash: createHash('sha256').update(JSON.stringify(next)).digest('hex'),
            },
          })
      }),
    )
  }

  /**
   * 재리뷰(FR-028): 승인본에서 새 버전 초안을 만들고, 체크리스트·결재선을 게이트의 최신 템플릿으로 다시 맞춘다
   * (새 항목은 미응답, 사라진 항목은 버림). 근거는 아직 현재 승인 버전인 것만 옮긴다.
   */
  async revise(actor: Subject, code: string): Promise<{ versionNo: number; created: boolean }> {
    return insideArea('REV', () =>
      this.db.transaction(async () => {
        const { artifact } = await this.reader.visible(actor, code)
        if (artifact.snapshot.type !== 'REV') throw new DomainError('not-found', '리뷰 없음')
        const approved = artifact.approved
        if (!approved || artifact.snapshot.lifecycle !== 'active')
          throw new DomainError('conflict', '승인된 리뷰만 재리뷰할 수 있음')
        if (!this.canEdit(actor, artifact)) throw new DomainError('forbidden', '리뷰 편집 권한 없음')
        const review = await this.store.review(artifact.snapshot.id)
        if (!review) throw new DomainError('not-found', '리뷰 없음')
        const result = await this.kernel.revise(actor, code)
        if (!result.created) return result
        const { artifact: next } = await this.reader.visible(actor, code)
        const draft = next.latest
        const { checklist, line } = await this.latestTemplates(review.gateId)
        const body = parseBody(approved.body)
        const aligned: RevBody = {
          ...body,
          templates: { checklistVersionId: checklist.id, approvalLineVersionId: line.id },
          answers: alignAnswers(
            body.answers,
            checklist.items.map((i) => i.no),
          ),
        }
        await this.kernel.editDraft(
          actor,
          code,
          draft.versionNo,
          draft.lock,
          { title: draft.title, summary: summaryOf(aligned), body: aligned },
          { quiet: true },
        )
        await this.syncGrounds(
          actor,
          code,
          draft.versionNo,
          draft.id,
          await this.currentGroundsOf(approved.id),
        )
        await this.reviews.addEditor(draft.id, actor.userId)
        await this.audit.record({
          action: 'rev.revised',
          targetType: 'artifact',
          targetId: code,
          after: {
            citation: formatCitation(code, draft.versionNo),
            checklistVersionNo: checklist.versionNo,
            approvalLineVersionNo: line.versionNo,
          },
        })
        return result
      }),
    )
  }

  private async openCycleFor(
    actor: Subject,
    system: Awaited<ReturnType<CyclesService['requireSystem']>>,
    input: CreateReviewInput,
  ) {
    const cycle = input.cycleId
      ? await this.store.cycle(input.cycleId)
      : input.newCycle
        ? await this.cycles.create(actor, system, input.newCycle)
        : null
    const family = await this.store.systemFamily(system.id)
    if (!cycle || !family.includes(cycle.systemId))
      throw invalidField('cycleId', '이 시스템의 회차를 골라 주세요')
    if (cycle.status !== 'open') throw invalidField('cycleId', '종료된 회차에는 새 리뷰를 만들 수 없습니다')
    return cycle
  }

  private async latestTemplates(gateId: string) {
    const checklist = await this.gates.latestChecklist(gateId)
    const line = await this.gates.latestLine(gateId)
    if (!checklist || !line) throw new DomainError('conflict', '게이트에 체크리스트·결재선 틀이 없음')
    return { checklist, line }
  }

  /** 재리뷰로 옮길 근거: 아직 현재 승인 버전인 것만 */
  private async currentGroundsOf(versionId: string): Promise<GroundRef[]> {
    const current = (await this.citations.views(await this.groundsOf(versionId))).filter((g) => !g.retired)
    return current.map(({ code, versionNo, itemNo }) => ({ code, versionNo, ...(itemNo ? { itemNo } : {}) }))
  }

  /** 버전 근거: 커널 참조(원칙·기준선·ADR 버전) + 기준선 항목 번호 */
  async groundsOf(versionId: string): Promise<GroundRef[]> {
    const refs = await this.db.client.artifactReference.findMany({
      where: { fromVersionId: versionId, relation: 'grounds' },
      select: { id: true, toVersionNo: true, to: { select: { code: true } } },
      orderBy: { createdAt: 'asc' },
    })
    const items = await this.store.groundItems([versionId])
    return refs.flatMap((r) => {
      const own = items.filter((i) => i.referenceId === r.id)
      return own.length === 0
        ? [{ code: r.to.code, versionNo: r.toVersionNo }]
        : own.map((i) => ({ code: r.to.code, versionNo: r.toVersionNo, itemNo: i.itemNo }))
    })
  }

  async loadEditable(actor: Subject, code: string, versionNo: number) {
    const { artifact, version } = await this.load(actor, code, versionNo)
    if (artifact.snapshot.lifecycle !== 'active' || !this.canEdit(actor, artifact))
      throw new DomainError('forbidden', '리뷰 편집 권한 없음')
    if (!isEditableVersion(version)) throw new DomainError('conflict', '작성 중·반려 버전만 고칠 수 있음')
    return { artifact, version }
  }

  async loadLatest(actor: Subject, code: string) {
    const { artifact } = await this.reader.visible(actor, code)
    if (artifact.snapshot.type !== 'REV') throw new DomainError('not-found', '리뷰 없음')
    return { artifact }
  }

  async load(actor: Subject, code: string, versionNo: number) {
    const { artifact, versions } = await this.reader.visible(actor, code)
    if (artifact.snapshot.type !== 'REV') throw new DomainError('not-found', '리뷰 없음')
    const version = versions.find((v) => v.versionNo === versionNo)
    if (!version) throw new DomainError('not-found', '버전 없음')
    return { artifact, version }
  }

  /** 편집: 작성자·담당자·편집자(수행팀 포함), 그 부문 아키텍트 */
  canEdit(actor: Subject, artifact: ReviewArtifact): boolean {
    const division = artifact.snapshot.divisionCodes[0]
    if (!division) return false
    const involved = artifact.snapshot.authorId === actor.userId || artifact.snapshot.ownerId === actor.userId
    return (involved && canCreateReview(actor, division)) || isDivisionArchitect(actor, division)
  }

  /**
   * 근거(FR-010): 새 근거는 현재 승인된 활성 버전만(헌장), 기준선 항목은 그 버전의 자기 항목만.
   * 커널 참조는 버전 단위, 항목 번호는 review_ground_item 행.
   */
  private async syncGrounds(
    actor: Subject,
    code: string,
    versionNo: number,
    versionId: string,
    grounds: readonly GroundRef[],
  ): Promise<void> {
    if (grounds.length > GROUNDS_MAX) throw invalidField('grounds', `근거는 ${GROUNDS_MAX}개까지입니다`)
    const checked = await this.citations.check('grounds', grounds, await this.groundsOf(versionId))
    const versions = [...new Set(checked.map((g) => formatCitation(g.code, g.versionNo)))]
    await this.kernel.setReferences(actor, { code, versionNo }, 'grounds', versions)
    const refs = await this.db.client.artifactReference.findMany({
      where: { fromVersionId: versionId, relation: 'grounds' },
      select: { id: true, toVersionNo: true, to: { select: { code: true } } },
    })
    const refOf = new Map(refs.map((r) => [formatCitation(r.to.code, r.toVersionNo), r.id]))
    await this.store.replaceGroundItems(
      versionId,
      checked.flatMap((g) => {
        const referenceId = refOf.get(formatCitation(g.code, g.versionNo))
        return g.itemNo !== undefined && referenceId ? [{ referenceId, itemNo: g.itemNo }] : []
      }),
    )
  }

  /** 주요 사용 기술: 병합 해석, 새로 고르는 사용 중지 기술 거부, 중복 제거 */
  private async checkTechnologies(ids: readonly string[], before: readonly string[]): Promise<string[]> {
    const unique = [...new Set(ids)]
    if (unique.length > TECHNOLOGIES_MAX)
      throw invalidField('technologyIds', `기술은 ${TECHNOLOGIES_MAX}개까지입니다`)
    const resolved = await this.technologies.resolve(unique)
    const result: string[] = []
    unique.forEach((id, i) => {
      const tech = resolved.get(id)
      if (!tech) throw invalidField(`technologyIds.${i}`, '기술 목록에 없는 기술입니다')
      if (!tech.active && !before.includes(id) && !before.includes(tech.id))
        throw invalidField(`technologyIds.${i}`, '사용 중지된 기술은 새로 고를 수 없습니다')
      if (!result.includes(tech.id)) result.push(tech.id)
    })
    return result
  }
}
