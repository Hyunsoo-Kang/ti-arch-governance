import { Inject, Injectable } from '@nestjs/common'
import {
  type ArchitectArea,
  areasOf,
  authorize,
  type DivisionCode,
  hasRole,
  type Subject,
} from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import {
  ArtifactReader,
  COMMENT_POLICIES,
  type CommentPolicies,
  etagOf,
  formatCitation,
  userRef,
  type UserRefView,
  type VersionStatus,
} from '../../artifacts/index.js'
import { BaselineConformance } from '../../baselines/index.js'
import {
  REVIEW_REPOSITORY,
  type ReviewRepository,
  type ReviewRequestView,
  ReviewViews,
} from '../../reviews/index.js'
import { SystemService, TechnologyService } from '../../taxonomy/index.js'
import { type AdrBody, type AdrScope, parseBody, scopeDivisions } from '../domain/adr-body.js'
import { type AdrProblem, adrReadiness } from '../domain/readiness.js'
import { canEditAdr, isAdrArchitect, isProposer } from './adr-access.js'
import { ADR_REPOSITORY, type AdrRepository } from './adr.repository.js'
import { AdrWriter } from './adr-writer.js'

type Loaded = Awaited<ReturnType<ArtifactReader['visible']>>
type Artifact = Loaded['artifact']
type Version = Loaded['versions'][number]

export interface Ref {
  id: string
  name: string
}

export interface GroundView {
  citation: string
  kind: 'principle' | 'baseline-item'
  code: string
  versionNo: number
  itemNo: number | null
  name: string
  technology: string | null
  level: string | null
  state: 'current' | 'superseded' | 'deprecated'
  latestVersionNo: number | null
}

export interface SupersedeView {
  code: string
  versionNo: number
  title: string
  status: string
}

export interface ConflictView {
  technology: Ref
  citation: string
  level: 'prohibited' | 'sunset'
  versionLabel: string
  division: DivisionCode
  requirement: string
}

export type DisplayStatus = VersionStatus | 'proposal' | 'superseded_by'

export interface AdrVersionView {
  code: string
  versionNo: number
  citation: string
  status: VersionStatus
  displayStatus: DisplayStatus
  proposal: boolean
  area: ArchitectArea
  title: string
  scope: AdrScope
  context: string
  drivers: string[]
  options: AdrBody['options']
  decision: { optionNo: number; optionName: string; rationale: string } | null
  consequences: AdrBody['consequences']
  technologies: Ref[]
  systems: Ref[]
  grounds: GroundView[]
  supersedes: SupersedeView[]
  supersededBy: { code: string; title: string } | null
  exception: {
    reason: string
    conflicts: { citation: string; technology: string; level: string; division: string }[]
  } | null
  conformance: ConflictView[]
  problems: AdrProblem[]
  needsReview: boolean
  needsReviewCauses: string[]
  latestApprovedVersionNo: number | null
  owner: UserRefView
  author: UserRefView
  editors: UserRefView[]
  approvedAt: string | null
  createdAt: string
  reviewRequest: ReviewRequestView | null
  unresolvedComments: number
  etag: string
  permissions: {
    edit: boolean
    requestReview: boolean
    takeover: boolean
    returnProposal: boolean
    manageReview: boolean
    decide: boolean
    revise: boolean
    supersede: boolean
    deprecate: boolean
    comment: boolean
    metadata: boolean
    export: boolean
    clearNeedsReview: boolean
  }
}

const EDITABLE = new Set<VersionStatus>(['draft', 'rejected'])
const AREA_LABEL: Record<ArchitectArea, string> = { AA: 'AA', TA: 'TA', DA: 'DA' }
const DIVISION_LABEL: Record<string, string> = {
  COMMON: '전사 공통',
  FIN: '금융',
  AIR: '항공',
  LOG: '물류',
  MOB: '모빌리티',
}

/** 기준선 검토자 요건 라벨(예: "TA · 금융 아키텍트") */
export function requirementLabel(area: ArchitectArea, scope: readonly DivisionCode[]): string {
  return `${AREA_LABEL[area]} · ${scope.map((d) => DIVISION_LABEL[d] ?? d).join('·')} 아키텍트`
}

/** ADR 버전 보기(US1·US3). 본문 해석·근거 상태·기준선 대비·사전 검사·권한을 한 번에 만든다. */
@Injectable()
export class AdrViews {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(AdrWriter) private readonly writer: AdrWriter,
    @Inject(TechnologyService) private readonly technologies: TechnologyService,
    @Inject(SystemService) private readonly systems: SystemService,
    @Inject(BaselineConformance) private readonly conformance: BaselineConformance,
    @Inject(ADR_REPOSITORY) private readonly adrs: AdrRepository,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(ReviewViews) private readonly reviewViews: ReviewViews,
    @Inject(COMMENT_POLICIES) private readonly commentPolicies: CommentPolicies,
    @Inject(Database) private readonly db: Database,
  ) {}

  async load(actor: Subject, code: string) {
    const visible = await this.reader.visible(actor, code)
    if (visible.artifact.snapshot.type !== 'ADR') throw new DomainError('not-found', 'ADR 없음')
    return visible
  }

  async version(actor: Subject, code: string, versionNo: number): Promise<AdrVersionView> {
    const { artifact, versions } = await this.load(actor, code)
    const version = versions.find((v) => v.versionNo === versionNo)
    if (!version) throw new DomainError('not-found', '버전 없음')
    return this.build(actor, artifact, version)
  }

  async build(actor: Subject, artifact: Artifact, version: Version): Promise<AdrVersionView> {
    const s = artifact.snapshot
    const body = parseBody(version.body)
    const row = await this.adrs.adr(s.id)
    if (!row) throw new DomainError('not-found', 'ADR 없음')
    const area = row.architectArea
    const editable = EDITABLE.has(version.status) && !version.approvedAt
    const [techs, systems, grounds, supersedes, editorMap, requests, comments, proposal, supersededBy] =
      await Promise.all([
        this.technologies.resolve(body.technologyIds),
        this.systems.resolve(body.systemIds),
        this.grounds(version.id),
        this.supersedes(version.id),
        this.reviews.editors([version.id]),
        this.reviews.requests([version.id]),
        this.db.client.artifactComment.count({
          where: { versionId: version.id, parentId: null, resolvedAt: null },
        }),
        this.writer.ownerIsArchitect(artifact, area).then((owned) => !owned),
        row.supersededByArtifactId ? this.titleOf(row.supersededByArtifactId) : Promise.resolve(null),
      ])
    const conformance = editable ? await this.conflicts(scopeDivisions(body.scope), body.technologyIds) : []
    const problems = editable
      ? adrReadiness({
          title: version.title,
          body,
          groundsCount: grounds.length,
          supersedes: supersedes.map((x) => ({ code: x.code, approved: x.status === 'approved' })),
          conflicts: conformance.map((c) => c.citation),
        })
      : []
    const editors = editorMap.get(version.id) ?? []
    const request = this.reviewViews.current(requests)
    const users = await this.reader.users([
      s.ownerId,
      s.authorId,
      version.createdBy,
      ...editors,
      ...(request ? [request.requestedBy, ...request.reviewers.map((r) => r.userId)] : []),
    ])
    const open = request?.status === 'open' ? request : null
    const active = s.lifecycle === 'active'
    const architect = active && isAdrArchitect(actor, area, s.divisionCodes)
    const canEdit = active && canEditAdr(actor, area, s)
    const resource = {
      type: s.type,
      architectArea: null,
      divisionCodes: s.divisionCodes,
      authorId: s.authorId,
      ownerId: s.ownerId,
      participantIds: version.participantIds,
      approved: Boolean(version.approvedAt),
    }
    const commentable = !version.approvedAt && !['superseded', 'deprecated'].includes(version.status)
    const policy = this.commentPolicies.get('ADR')
    const laterDraft = artifact.versions.some((v) => !v.approvedAt && v.versionNo > version.versionNo)
    const current = s.approvedVersionNo === version.versionNo
    const needsReview = version.needsReviewSince !== null
    const option = body.options.find((o) => o.no === body.decision?.optionNo)
    const exceptionTechs = body.exception
      ? await this.technologies.resolve(body.exception.conflicts.map((c) => c.technologyId))
      : new Map<string, { name: string }>()

    return {
      code: s.code,
      versionNo: version.versionNo,
      citation: formatCitation(s.code, version.versionNo),
      status: version.status,
      displayStatus:
        supersededBy && current ? 'superseded_by' : proposal && editable ? 'proposal' : version.status,
      proposal: proposal && !artifact.approved,
      area,
      title: version.title,
      scope: body.scope,
      context: body.context,
      drivers: body.drivers,
      options: body.options,
      decision: body.decision && option ? { ...body.decision, optionName: option.name } : null,
      consequences: body.consequences,
      technologies: body.technologyIds.map((id) => ({
        id: techs.get(id)?.id ?? id,
        name: techs.get(id)?.name ?? '알 수 없는 기술',
      })),
      systems: body.systemIds.map((id) => ({
        id: systems.get(id)?.id ?? id,
        name: systems.get(id)?.name ?? '알 수 없는 시스템',
      })),
      grounds,
      supersedes,
      supersededBy,
      exception: body.exception
        ? {
            reason: body.exception.reason,
            conflicts: body.exception.conflicts.map((c) => ({
              citation: c.citation,
              technology: exceptionTechs.get(c.technologyId)?.name ?? '',
              level: c.level,
              division: c.division,
            })),
          }
        : null,
      conformance,
      problems,
      needsReview,
      needsReviewCauses: needsReview ? this.causes(grounds, supersedes) : [],
      latestApprovedVersionNo: s.approvedVersionNo,
      owner: userRef(users, s.ownerId),
      author: userRef(users, s.authorId),
      editors: editors.map((id) => userRef(users, id)),
      approvedAt: version.approvedAt?.toISOString() ?? null,
      createdAt: version.createdAt.toISOString(),
      reviewRequest: request ? await this.reviewViews.requestView(request, area, users) : null,
      unresolvedComments: comments,
      etag: etagOf(version.lock),
      permissions: {
        edit: canEdit && editable,
        requestReview: architect && editable && !open && !proposal,
        takeover: architect && proposal && !artifact.approved,
        returnProposal: architect && proposal && !artifact.approved,
        manageReview: architect && open !== null,
        decide: Boolean(
          open?.reviewers.some((r) => r.userId === actor.userId && r.decision === 'pending' && !r.removedAt),
        ),
        revise: architect && version.status === 'approved' && current && !laterDraft,
        supersede:
          active &&
          version.status === 'approved' &&
          current &&
          (areasOf(actor).length > 0 || isProposer(actor)),
        deprecate: architect,
        comment:
          commentable &&
          (policy
            ? await policy.canWrite(actor, { versionId: version.id, resource })
            : authorize(actor, 'artifact.write', resource)),
        metadata: active && authorize(actor, 'artifact.metadata', resource),
        export:
          Boolean(version.approvedAt) &&
          actor.active &&
          (hasRole(actor, 'admin') || actor.assignments.some((a) => a.role === 'architect')),
        clearNeedsReview: architect && needsReview,
      },
    }
  }

  /** 검토 요청 사전 검사만(검토 프로필용) */
  async readinessOf(version: {
    id: string
    title: string
    body: unknown
  }): Promise<{ problems: AdrProblem[]; conflicts: ConflictView[] }> {
    const body = parseBody(version.body)
    const [grounds, supersedes] = await Promise.all([this.grounds(version.id), this.supersedes(version.id)])
    const conflicts = await this.conflicts(scopeDivisions(body.scope), body.technologyIds)
    return {
      conflicts,
      problems: adrReadiness({
        title: version.title,
        body,
        groundsCount: grounds.length,
        supersedes: supersedes.map((x) => ({ code: x.code, approved: x.status === 'approved' })),
        conflicts: conflicts.map((c) => c.citation),
      }),
    }
  }

  /** 기준선 대비 어긋남(FR-008) + 필요한 기준선 검토자 요건 라벨 */
  async conflicts(
    divisions: readonly DivisionCode[],
    technologyIds: readonly string[],
  ): Promise<ConflictView[]> {
    const found = await this.conformance.check({ divisionCodes: divisions, technologyIds })
    if (found.length === 0) return []
    const techs = await this.technologies.resolve(found.map((c) => c.technologyId))
    return found.map((c) => ({
      technology: { id: c.technologyId, name: techs.get(c.technologyId)?.name ?? '' },
      citation: c.citation,
      level: c.level,
      versionLabel: c.versionLabel,
      division: c.division,
      requirement: requirementLabel(c.baseline.area, c.baseline.scope),
    }))
  }

  /** 근거(원칙 버전·기준선 항목)와 대상의 현재 상태 */
  async grounds(versionId: string): Promise<GroundView[]> {
    const refs = await this.db.client.artifactReference.findMany({
      where: { fromVersionId: versionId, relation: 'grounds' },
      select: { id: true, toVersionNo: true, to: { select: { code: true } } },
      orderBy: { createdAt: 'asc' },
    })
    const items = await this.adrs.groundItems([versionId])
    const result: GroundView[] = []
    for (const ref of refs) {
      const { artifact, versions } = await this.reader.unchecked(ref.to.code)
      const pinned = versions.find((v) => v.versionNo === ref.toVersionNo)
      const state: GroundView['state'] =
        artifact.snapshot.lifecycle === 'deprecated' || pinned?.status === 'deprecated'
          ? 'deprecated'
          : pinned?.status === 'superseded'
            ? 'superseded'
            : 'current'
      const base = {
        code: ref.to.code,
        versionNo: ref.toVersionNo,
        name: pinned?.title ?? '',
        state,
        latestVersionNo: artifact.snapshot.approvedVersionNo,
      }
      const own = items.filter((i) => i.referenceId === ref.id)
      if (artifact.snapshot.type === 'BSL') {
        const citable = await this.conformance.citableItems(ref.to.code, ref.toVersionNo)
        for (const item of own) {
          const found = citable.find((c) => c.itemNo === item.itemNo && c.code === ref.to.code)
          result.push({
            ...base,
            kind: 'baseline-item',
            itemNo: item.itemNo,
            citation: `${formatCitation(ref.to.code, ref.toVersionNo)} #${item.itemNo}`,
            technology: found?.technology.name ?? null,
            level: found?.level ?? null,
          })
        }
      } else
        result.push({
          ...base,
          kind: 'principle',
          itemNo: null,
          citation: formatCitation(ref.to.code, ref.toVersionNo),
          technology: null,
          level: null,
        })
    }
    return result
  }

  /** 대체할 ADR과 그 현재 상태(승인 상태가 아니면 사전 검사가 막음) */
  async supersedes(versionId: string): Promise<SupersedeView[]> {
    const refs = await this.db.client.artifactReference.findMany({
      where: { fromVersionId: versionId, relation: 'supersedes' },
      select: {
        toVersionNo: true,
        to: { select: { id: true, code: true, lifecycle: true, approvedVersionNo: true } },
      },
      orderBy: { createdAt: 'asc' },
    })
    const rows = await this.adrs.adrs(refs.map((r) => r.to.id))
    return Promise.all(
      refs.map(async (r) => {
        const { versions } = await this.reader.unchecked(r.to.code)
        const pinned = versions.find((v) => v.versionNo === r.toVersionNo)
        const superseded = Boolean(rows.get(r.to.id)?.supersededByArtifactId)
        const status = superseded
          ? 'superseded_by'
          : r.to.lifecycle === 'deprecated'
            ? 'deprecated'
            : r.to.approvedVersionNo
              ? 'approved'
              : 'draft'
        return { code: r.to.code, versionNo: r.toVersionNo, title: pinned?.title ?? '', status }
      }),
    )
  }

  private async titleOf(artifactId: string): Promise<{ code: string; title: string } | null> {
    const row = await this.db.client.artifact.findUnique({
      where: { id: artifactId },
      select: { code: true, approvedTitle: true, searchTitle: true },
    })
    return row ? { code: row.code, title: row.approvedTitle ?? row.searchTitle } : null
  }

  /** 재검토 필요 원인(FR-018): 개정·폐기된 근거 */
  private causes(grounds: readonly GroundView[], supersedes: readonly SupersedeView[]): string[] {
    const seen = new Set<string>()
    const fromGrounds = grounds.flatMap((g) => {
      if (g.state === 'current' && !(g.latestVersionNo && g.latestVersionNo > g.versionNo)) return []
      if (seen.has(g.code)) return []
      seen.add(g.code)
      const kind = g.kind === 'principle' ? '근거 원칙' : '근거 기준선'
      return [
        g.state === 'deprecated'
          ? `${kind} ${g.code}이 폐기됨`
          : `${kind} ${g.code}이 v${g.latestVersionNo ?? g.versionNo}로 개정됨`,
      ]
    })
    const fromSupersedes = supersedes
      .filter((x) => x.status === 'superseded_by' || x.status === 'deprecated')
      .map((x) => `대체 대상 ${x.code}의 상태가 바뀜`)
    return [...fromGrounds, ...fromSupersedes]
  }
}
