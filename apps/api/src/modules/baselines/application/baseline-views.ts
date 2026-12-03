import { Inject, Injectable } from '@nestjs/common'
import {
  type ArchitectArea,
  authorize,
  canEditAreaDocument,
  type DivisionCode,
  type Subject,
} from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { kstToday } from '../../../shared/time/date.js'
import {
  ArtifactReader,
  COMMENT_POLICIES,
  type CommentPolicies,
  etagOf,
  formatCitation,
  isEditableVersion,
  userRef,
} from '../../artifacts/index.js'
import {
  REVIEW_REPOSITORY,
  type ReviewRepository,
  type ReviewRequestRow,
  ReviewViews,
} from '../../reviews/index.js'
import { type RelationView, type ResolvedTechnology, TechnologyService } from '../../taxonomy/index.js'
import {
  type BaselineBody,
  type BaselineItem,
  coversScope,
  parseBody,
  scopeDivisions,
  scopeSchema,
} from '../domain/baseline-body.js'
import { effectiveItems } from '../domain/effective-items.js'
import { type DependencyEdge, readiness, type ReadinessProblem } from '../domain/readiness.js'
import { rangeLabel } from '../domain/version-range.js'
import type {
  BaselinePermissions,
  BaselineVersionView,
  ItemView,
  ReferenceState,
  ReferenceView,
} from './baseline-view-types.js'
import { CategoryCatalog, specViews } from './category-catalog.js'
import { canExport } from './radar-query.js'

export type { BaselineVersionView, ItemView, ReferenceView, TermRef } from './baseline-view-types.js'

type Loaded = Awaited<ReturnType<ArtifactReader['visible']>>
type Artifact = Loaded['artifact']
type Version = Loaded['versions'][number]
type Technologies = Map<string, ResolvedTechnology>
type Relations = Map<string, RelationView[]>

const RETIRED_STATUSES: ReadonlySet<string> = new Set(['superseded', 'deprecated'])

interface PinnedRef {
  code: string
  versionNo: number
  name: string
  body: unknown
  latestVersionNo: number | null
  state: ReferenceState
  needsReview: boolean
}

interface ItemContext {
  code: string
  versionNo: number
  base: PinnedRef | null
  techs: Technologies
  relations: Relations
  catalog: Awaited<ReturnType<CategoryCatalog['load']>>
  commentCounts: ReadonlyMap<string, number>
  today: string
}

interface ReadinessContext {
  title: string
  body: BaselineBody
  grounds: readonly PinnedRef[]
  baseItems: BaselineItem[] | null
  techs: Technologies
  relations: Relations
  today: string
}

@Injectable()
export class BaselineViews {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(TechnologyService) private readonly technologies: TechnologyService,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(ReviewViews) private readonly reviewViews: ReviewViews,
    @Inject(COMMENT_POLICIES) private readonly commentPolicies: CommentPolicies,
    @Inject(Database) private readonly db: Database,
    @Inject(CategoryCatalog) private readonly catalog: CategoryCatalog,
  ) {}

  async load(actor: Subject, code: string) {
    const visible = await this.reader.visible(actor, code)
    if (visible.artifact.snapshot.type !== 'BSL') throw new DomainError('not-found', '기준선 없음')
    return visible
  }

  async version(actor: Subject, code: string, versionNo: number): Promise<BaselineVersionView> {
    const { artifact, versions } = await this.load(actor, code)
    const version = versions.find((v) => v.versionNo === versionNo)
    if (!version) throw new DomainError('not-found', '버전 없음')
    return this.build(actor, artifact, version)
  }

  async build(actor: Subject, artifact: Artifact, version: Version): Promise<BaselineVersionView> {
    const s = artifact.snapshot
    const area = areaOf(s.architectArea)
    const body = parseBody(version.body)
    const today = kstToday()
    const [grounds, bases, editorMap, requests, comments, notices] = await Promise.all([
      this.pinned(version.id, 'grounds'),
      this.pinned(version.id, 'extends'),
      this.reviews.editors([version.id]),
      this.reviews.requests([version.id]),
      this.db.client.artifactComment.findMany({
        where: { versionId: version.id, parentId: null, resolvedAt: null },
        select: { anchor: true },
      }),
      this.db.client.baselineSunsetNotice.findMany({
        where: { versionId: version.id },
        orderBy: { itemNo: 'asc' },
      }),
    ])
    const base = bases[0] ?? null
    const baseItems = base ? parseBody(base.body).items : null
    const techs = await this.technologies.resolve(
      [...body.items, ...(baseItems ?? [])].map((i) => i.technologyId),
    )
    const [catalog, relations] = await Promise.all([this.catalog.load(), this.relationsOf(techs)])
    const items = itemViews(body.items, baseItems, {
      code: s.code,
      versionNo: version.versionNo,
      base,
      techs,
      relations,
      catalog,
      commentCounts: countByAnchor(comments),
      today,
    })
    const editable = isEditableVersion(version)
    const problems = editable
      ? readinessOf({ title: version.title, body, grounds, baseItems, techs, relations, today })
      : []
    const editors = editorMap.get(version.id) ?? []
    const request = this.reviewViews.current(requests)
    const users = await this.reader.users([
      version.createdBy,
      ...editors,
      ...(request ? [request.requestedBy, ...request.reviewers.map((r) => r.userId)] : []),
    ])
    const needsReview = version.needsReviewSince !== null

    return {
      code: s.code,
      area,
      versionNo: version.versionNo,
      citation: formatCitation(s.code, version.versionNo),
      status: version.status,
      name: version.title,
      overview: body.overview,
      scope: body.scope,
      items,
      grounds: grounds.map(toView),
      base: base ? toView(base) : null,
      problems,
      needsReview,
      needsReviewCauses: needsReview ? causesOf([...grounds, ...bases], notices, body.items, techs) : [],
      latestApprovedVersionNo: s.approvedVersionNo,
      author: userRef(users, version.createdBy),
      editors: editors.map((id) => userRef(users, id)),
      approvedAt: version.approvedAt?.toISOString() ?? null,
      createdAt: version.createdAt.toISOString(),
      reviewRequest: request ? await this.reviewViews.requestView(request, area, users) : null,
      unresolvedComments: comments.length,
      etag: etagOf(version.lock),
      permissions: await this.permissions(actor, artifact, version, area, editable, request),
    }
  }

  /** 검토 요청 사전 검사만 계산한다(검토 프로필용). */
  async problemsOf(version: { id: string; title: string; body: unknown }): Promise<ReadinessProblem[]> {
    const body = parseBody(version.body)
    const [grounds, bases] = await Promise.all([
      this.pinned(version.id, 'grounds'),
      this.pinned(version.id, 'extends'),
    ])
    const baseItems = bases[0] ? parseBody(bases[0].body).items : null
    const techs = await this.technologies.resolve(
      [...body.items, ...(baseItems ?? [])].map((i) => i.technologyId),
    )
    const relations = await this.relationsOf(techs)
    return readinessOf({
      title: version.title,
      body,
      grounds,
      baseItems,
      techs,
      relations,
      today: kstToday(),
    })
  }

  private relationsOf(techs: Technologies): Promise<Relations> {
    return this.technologies.relationsOf([...new Set([...techs.values()].map((t) => t.id))])
  }

  private async permissions(
    actor: Subject,
    artifact: Artifact,
    version: Version,
    area: ArchitectArea,
    editable: boolean,
    request: ReviewRequestRow | null,
  ): Promise<BaselinePermissions> {
    const s = artifact.snapshot
    const open = request?.status === 'open' ? request : null
    const canEdit = s.lifecycle === 'active' && canEditAreaDocument(actor, area, s.divisionCodes)
    const resource = {
      type: s.type,
      architectArea: s.architectArea,
      divisionCodes: s.divisionCodes,
      authorId: s.authorId,
      ownerId: s.ownerId,
      participantIds: version.participantIds,
      approved: Boolean(version.approvedAt),
    }
    const commentable = !version.approvedAt && !RETIRED_STATUSES.has(version.status)
    const policy = this.commentPolicies.get('BSL')
    const laterDraft = artifact.versions.some((v) => !v.approvedAt && v.versionNo > version.versionNo)
    return {
      edit: canEdit && editable,
      requestReview: canEdit && editable && !open,
      manageReview: canEdit && open !== null,
      decide: Boolean(
        open?.reviewers.some((r) => r.userId === actor.userId && r.decision === 'pending' && !r.removedAt),
      ),
      revise:
        canEdit && version.status === 'approved' && s.approvedVersionNo === version.versionNo && !laterDraft,
      deprecate: canEdit,
      comment:
        commentable &&
        (policy
          ? await policy.canWrite(actor, { versionId: version.id, resource })
          : authorize(actor, 'artifact.write', resource)),
      metadata: s.lifecycle === 'active' && authorize(actor, 'artifact.metadata', resource),
      export: Boolean(version.approvedAt) && canExport(actor),
      clearNeedsReview: canEdit && version.needsReviewSince !== null,
    }
  }

  /** 근거·기반 참조와 대상의 현재 상태 */
  private async pinned(versionId: string, relation: 'grounds' | 'extends'): Promise<PinnedRef[]> {
    const rows = await this.db.client.artifactReference.findMany({
      where: { fromVersionId: versionId, relation },
      select: { toVersionNo: true, needsReview: true, to: { select: { code: true } } },
      orderBy: { createdAt: 'asc' },
    })
    return Promise.all(
      rows.map(async (row) => {
        const { artifact, versions } = await this.reader.unchecked(row.to.code)
        const pinned = versions.find((v) => v.versionNo === row.toVersionNo)
        return {
          code: row.to.code,
          versionNo: row.toVersionNo,
          name: pinned?.title ?? '',
          body: pinned?.body ?? null,
          latestVersionNo: artifact.snapshot.approvedVersionNo,
          state: referenceStateOf(artifact.snapshot.lifecycle, pinned?.status),
          needsReview: row.needsReview,
        }
      }),
    )
  }
}

function areaOf(area: ArchitectArea | null): ArchitectArea {
  if (!area) throw new DomainError('not-found', '기준선 없음')
  return area
}

function referenceStateOf(lifecycle: string, pinnedStatus: string | undefined): ReferenceState {
  if (lifecycle === 'deprecated' || pinnedStatus === 'deprecated') return 'deprecated'
  if (pinnedStatus === 'superseded') return 'superseded'
  return 'current'
}

function countByAnchor(comments: readonly { anchor: string | null }[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const c of comments) if (c.anchor) counts.set(c.anchor, (counts.get(c.anchor) ?? 0) + 1)
  return counts
}

/** 기반 기준선의 상속·재정의를 반영한 유효 항목 보기 */
function itemViews(
  own: readonly BaselineItem[],
  baseItems: BaselineItem[] | null,
  ctx: ItemContext,
): ItemView[] {
  const { base, techs, catalog, relations, today } = ctx
  const resolve = (id: string) => techs.get(id)?.id ?? id
  const cite = (code: string, versionNo: number, item: BaselineItem) =>
    `${formatCitation(code, versionNo)} #${item.no} ${techs.get(item.technologyId)?.name ?? ''}`.trim()
  return effectiveItems(baseItems, own, resolve).map(({ item, origin, base: from }) => {
    const tech = techs.get(item.technologyId)
    const inherited = origin === 'inherited' && base
    return {
      no: item.no,
      technology: {
        id: tech?.id ?? item.technologyId,
        name: tech?.name ?? '알 수 없는 기술',
        aliases: tech?.aliases ?? [],
        relations: (tech && relations.get(tech.id)) || [],
      },
      category: catalog.resolve(item.categoryId, tech?.defaultCategoryId),
      specs: specViews(item.specs),
      minVersion: item.minVersion,
      maxVersion: item.maxVersion,
      versionLabel: rangeLabel({ min: item.minVersion, max: item.maxVersion }),
      level: item.level,
      sunsetOn: item.sunsetOn,
      sunsetPassed: item.level === 'sunset' && item.sunsetOn !== null && item.sunsetOn < today,
      description: item.description,
      replacementNo: item.replacementNo,
      citation: inherited ? cite(base.code, base.versionNo, item) : cite(ctx.code, ctx.versionNo, item),
      origin,
      overrides:
        origin === 'overridden' && from && base
          ? {
              citation: cite(base.code, base.versionNo, from),
              level: from.level,
              versionLabel: rangeLabel({ min: from.minVersion, max: from.maxVersion }),
            }
          : null,
      commentCount: inherited ? 0 : (ctx.commentCounts.get(`item:${item.no}`) ?? 0),
    }
  })
}

function readinessOf(ctx: ReadinessContext): ReadinessProblem[] {
  const { techs } = ctx
  const scope = scopeDivisions(ctx.body.scope)
  return readiness({
    name: ctx.title,
    body: ctx.body,
    grounds: ctx.grounds.map((g) => ({
      citation: formatCitation(g.code, g.versionNo),
      covers: covers(g.body, scope),
    })),
    baseItems: ctx.baseItems,
    today: ctx.today,
    resolve: (id) => techs.get(id)?.id ?? id,
    relations: dependencyEdges(ctx.relations),
    nameOf: (id) => techs.get(id)?.name ?? id,
  })
}

function covers(body: unknown, baselineScope: readonly DivisionCode[]): boolean {
  const parsed = scopeSchema.safeParse((body as { scope?: unknown } | null)?.scope)
  return parsed.success && coversScope(scopeDivisions(parsed.data), baselineScope)
}

/** 재검토 필요 원인(B15): 표시된 근거·기반 참조 + 기한 경과 알림 */
function causesOf(
  refs: readonly PinnedRef[],
  notices: readonly { itemNo: number }[],
  items: readonly BaselineItem[],
  techs: ReadonlyMap<string, { name: string }>,
): string[] {
  const fromRefs = refs
    .filter((r) => r.needsReview)
    .map((r) => {
      const kind = r.code.startsWith('PRN-') ? '근거 원칙' : '기반 기준선'
      return r.state === 'deprecated'
        ? `${kind} ${r.code}이 폐기됨`
        : `${kind} ${r.code}이 v${r.latestVersionNo ?? r.versionNo}로 개정됨`
    })
  const byNo = new Map(items.map((i) => [i.no, i]))
  const fromSunset = notices.flatMap((n) => {
    const item = byNo.get(n.itemNo)
    return item
      ? [
          `항목 #${n.itemNo} ${techs.get(item.technologyId)?.name ?? ''} 퇴출 기한(${item.sunsetOn ?? ''}) 지남`,
        ]
      : []
  })
  return [...fromRefs, ...fromSunset]
}

/** 기술별 관계 목록을 사전 검사용 간선(나가는 관계)으로 바꾼다. */
function dependencyEdges(relations: Relations): DependencyEdge[] {
  return [...relations.entries()].flatMap(([fromId, list]) =>
    list
      .filter((r) => r.direction === 'out')
      .map((r) => ({ fromId, toId: r.technology.id, kind: r.kind, versionNote: r.versionNote })),
  )
}

function toView(ref: PinnedRef): ReferenceView {
  return {
    code: ref.code,
    versionNo: ref.versionNo,
    name: ref.name,
    citation: formatCitation(ref.code, ref.versionNo),
    latestVersionNo: ref.latestVersionNo,
    state: ref.state,
  }
}
