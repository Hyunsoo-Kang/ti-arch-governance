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
  isEditableVersion,
  userRef,
} from '../../artifacts/index.js'
import { BaselineConformance } from '../../baselines/index.js'
import {
  REVIEW_REPOSITORY,
  type ReviewRepository,
  type ReviewRequestRow,
  ReviewViews,
} from '../../reviews/index.js'
import { SystemService, TechnologyService } from '../../taxonomy/index.js'
import { type AdrBody, parseBody, scopeDivisions } from '../domain/adr-body.js'
import { type AdrProblem } from '../domain/readiness.js'
import { baselineRequirement, requirementLabel } from '../domain/requirement-label.js'
import { canEditAdr, isAdrArchitect, isProposer } from './adr-access.js'
import { type AdrArtifact, AdrLoader, type AdrVersion } from './adr-loader.js'
import type {
  AdrPermissions,
  AdrVersionView,
  ConflictView,
  ExceptionSnapshotView,
  GroundView,
  Ref,
  SupersedeView,
} from './adr-view-types.js'
import { ADR_REPOSITORY, type AdrRepository } from './adr.repository.js'
import { groundStateOf, needsReviewCauses, readinessOf, refsOf, supersedeStatusOf } from './adr-view-rules.js'

export type {
  AdrVersionView,
  ConflictView,
  DisplayStatus,
  GroundView,
  Ref,
  SupersedeView,
} from './adr-view-types.js'

const RETIRED_STATUSES: ReadonlySet<string> = new Set(['superseded', 'deprecated'])

interface Parts {
  area: ArchitectArea
  body: AdrBody
  editable: boolean
  technologies: Ref[]
  systems: Ref[]
  grounds: GroundView[]
  supersedes: SupersedeView[]
  editors: string[]
  requests: ReviewRequestRow[]
  unresolvedComments: number
  proposal: boolean
  supersededBy: { code: string; title: string } | null
}

/** ADR 버전 보기(US1·US3). 본문 해석·근거 상태·기준선 대비·사전 검사·권한을 한 번에 만든다. */
@Injectable()
export class AdrViews {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(AdrLoader) private readonly loader: AdrLoader,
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

  async build(actor: Subject, artifact: AdrArtifact, version: AdrVersion): Promise<AdrVersionView> {
    const s = artifact.snapshot
    const parts = await this.parts(artifact, version)
    const { area, body, editable, grounds, supersedes, proposal, supersededBy } = parts
    const conformance = editable ? await this.conflicts(scopeDivisions(body.scope), body.technologyIds) : []
    const problems = editable ? readinessOf(version.title, body, grounds, supersedes, conformance) : []
    const request = this.reviewViews.current(parts.requests)
    const users = await this.reader.users([
      s.ownerId,
      s.authorId,
      version.createdBy,
      ...parts.editors,
      ...(request ? [request.requestedBy, ...request.reviewers.map((r) => r.userId)] : []),
    ])
    const current = s.approvedVersionNo === version.versionNo
    const needsReview = version.needsReviewSince !== null
    const option = body.options.find((o) => o.no === body.decision?.optionNo)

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
      technologies: parts.technologies,
      systems: parts.systems,
      grounds,
      supersedes,
      supersededBy,
      exception: await this.exceptionView(body),
      conformance,
      problems,
      needsReview,
      needsReviewCauses: needsReview ? needsReviewCauses(grounds, supersedes) : [],
      latestApprovedVersionNo: s.approvedVersionNo,
      owner: userRef(users, s.ownerId),
      author: userRef(users, s.authorId),
      editors: parts.editors.map((id) => userRef(users, id)),
      approvedAt: version.approvedAt?.toISOString() ?? null,
      createdAt: version.createdAt.toISOString(),
      reviewRequest: request ? await this.reviewViews.requestView(request, area, users) : null,
      unresolvedComments: parts.unresolvedComments,
      etag: etagOf(version.lock),
      permissions: await this.permissions(actor, artifact, version, parts, request),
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
    return { conflicts, problems: readinessOf(version.title, body, grounds, supersedes, conflicts) }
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
      requirementKey: baselineRequirement(c.baseline).key,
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
      const own = items.filter((i) => i.referenceId === ref.id).map((i) => i.itemNo)
      result.push(...(await this.groundViews(ref.to.code, ref.toVersionNo, own)))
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
        return {
          code: r.to.code,
          versionNo: r.toVersionNo,
          title: pinned?.title ?? '',
          status: supersedeStatusOf(superseded, r.to),
        }
      }),
    )
  }

  private async parts(artifact: AdrArtifact, version: AdrVersion): Promise<Parts> {
    const body = parseBody(version.body)
    const row = await this.adrs.adr(artifact.snapshot.id)
    if (!row) throw new DomainError('not-found', 'ADR 없음')
    const area = row.architectArea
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
        this.loader.ownerIsArchitect(artifact, area).then((owned) => !owned),
        row.supersededByArtifactId ? this.titleOf(row.supersededByArtifactId) : Promise.resolve(null),
      ])
    return {
      area,
      body,
      editable: isEditableVersion(version),
      technologies: refsOf(body.technologyIds, techs, '알 수 없는 기술'),
      systems: refsOf(body.systemIds, systems, '알 수 없는 시스템'),
      grounds,
      supersedes,
      editors: editorMap.get(version.id) ?? [],
      requests,
      unresolvedComments: comments,
      proposal,
      supersededBy,
    }
  }

  private async permissions(
    actor: Subject,
    artifact: AdrArtifact,
    version: AdrVersion,
    parts: Parts,
    request: ReviewRequestRow | null,
  ): Promise<AdrPermissions> {
    const s = artifact.snapshot
    const { area, editable, proposal } = parts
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
    const commentable = !version.approvedAt && !RETIRED_STATUSES.has(version.status)
    const policy = this.commentPolicies.get('ADR')
    const laterDraft = artifact.versions.some((v) => !v.approvedAt && v.versionNo > version.versionNo)
    const current = s.approvedVersionNo === version.versionNo
    const approvedCurrent = version.status === 'approved' && current
    return {
      edit: canEdit && editable,
      requestReview: architect && editable && !open && !proposal,
      takeover: architect && proposal && !artifact.approved,
      returnProposal: architect && proposal && !artifact.approved,
      manageReview: architect && open !== null,
      decide: Boolean(
        open?.reviewers.some((r) => r.userId === actor.userId && r.decision === 'pending' && !r.removedAt),
      ),
      revise: architect && approvedCurrent && !laterDraft,
      supersede: active && approvedCurrent && (areasOf(actor).length > 0 || isProposer(actor)),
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
      clearNeedsReview: architect && version.needsReviewSince !== null,
    }
  }

  private async exceptionView(body: AdrBody): Promise<ExceptionSnapshotView | null> {
    if (!body.exception) return null
    const techs = await this.technologies.resolve(body.exception.conflicts.map((c) => c.technologyId))
    return {
      reason: body.exception.reason,
      conflicts: body.exception.conflicts.map((c) => ({
        citation: c.citation,
        technology: techs.get(c.technologyId)?.name ?? '',
        level: c.level,
        division: c.division,
      })),
    }
  }

  /** 원칙은 버전 하나, 기준선은 인용한 항목마다 하나 */
  private async groundViews(
    code: string,
    versionNo: number,
    itemNos: readonly number[],
  ): Promise<GroundView[]> {
    const { artifact, versions } = await this.reader.unchecked(code)
    const pinned = versions.find((v) => v.versionNo === versionNo)
    const base = {
      code,
      versionNo,
      name: pinned?.title ?? '',
      state: groundStateOf(artifact.snapshot.lifecycle, pinned?.status),
      latestVersionNo: artifact.snapshot.approvedVersionNo,
    }
    const citation = formatCitation(code, versionNo)
    if (artifact.snapshot.type !== 'BSL')
      return [{ ...base, kind: 'principle', itemNo: null, citation, technology: null, level: null }]
    const citable = await this.conformance.citableItems(code, versionNo)
    return itemNos.map((itemNo) => {
      const found = citable.find((c) => c.itemNo === itemNo && c.code === code)
      return {
        ...base,
        kind: 'baseline-item',
        itemNo,
        citation: `${citation} #${itemNo}`,
        technology: found?.technology.name ?? null,
        level: found?.level ?? null,
      }
    })
  }

  private async titleOf(artifactId: string): Promise<{ code: string; title: string } | null> {
    const row = await this.db.client.artifact.findUnique({
      where: { id: artifactId },
      select: { code: true, approvedTitle: true, searchTitle: true },
    })
    return row ? { code: row.code, title: row.approvedTitle ?? row.searchTitle } : null
  }
}
