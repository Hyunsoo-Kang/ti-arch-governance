import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea, DivisionCode, Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { scopeFrom } from '../../../shared/scope/document-scope.js'
import {
  ArtifactReader,
  GetArtifactQuery,
  GetLinksQuery,
  type LinkView,
  type ProjectRefView,
  userRef,
  type UserRefView,
  type VersionStatus,
} from '../../artifacts/index.js'
import { REVIEW_REPOSITORY, type ReviewRepository, type ReviewRequestRow } from '../../reviews/index.js'
import { SystemService, TechnologyService } from '../../taxonomy/index.js'
import { type AdrScope, parseBody } from '../domain/adr-body.js'
import { AdrCatalog, type ListItem, type RowOf } from './adr-catalog.js'
import type { AdrVersionView, Ref } from './adr-view-types.js'
import { ADR_REPOSITORY, type AdrRepository } from './adr.repository.js'
import { AdrViews } from './adr-views.js'

/** 건수를 한 번에 묻는 기술 수 상한(기준선 하나의 항목 수 수준) */
export const TECHNOLOGY_COUNT_MAX = 100

export type ListStatus = VersionStatus | 'proposal'

export interface AdrListFilter {
  status?: ListStatus | undefined
  division?: DivisionCode | undefined
  area?: ArchitectArea | undefined
  systemId?: string | undefined
  technologyId?: string | undefined
  termId?: string | undefined
  tag?: string | undefined
  q?: string | undefined
  includeRetired?: boolean | undefined
  /** 프로젝트 `{부문}/{코드}` 또는 none */
  project?: string | undefined
  page: number
  limit: number
}

export interface AdrSummaryView {
  code: string
  title: string
  status: string
  supersededBy: string | null
  architectArea: ArchitectArea
  scope: AdrScope
  decision: string | null
  systems: Ref[]
  technologies: Ref[]
  needsReview: boolean
  hasException: boolean
  project: ProjectRefView | null
  updatedAt: string
}

export interface AdrHistoryView {
  versionNo: number
  status: VersionStatus
  author: UserRefView
  approvedBy: UserRefView[]
  approvedAt: string | null
  rejectionReasons: string[]
  createdAt: string
}

export interface AdrDetailView {
  code: string
  area: ArchitectArea
  owner: UserRefView
  project: ProjectRefView | null
  lifecycle: 'active' | 'deprecated'
  supersededBy: string | null
  supersededByOthers: { code: string; title: string }[]
  current: AdrVersionView
  openDraftVersionNo: number | null
  versions: AdrHistoryView[]
  referencedBy: LinkView[]
  terms: { id: string; scheme: string; code: string; label: string; active: boolean }[]
  tags: { id: string; name: string }[]
  etag: string
}

type HistoryVersion = {
  id: string
  versionNo: number
  status: VersionStatus
  createdBy: string
  approvedAt: Date | null
  createdAt: Date
}
type Users = Parameters<typeof userRef>[0]

function historyOf(
  version: HistoryVersion,
  requests: readonly ReviewRequestRow[],
  users: Users,
): AdrHistoryView {
  const mine = requests.filter((r) => r.versionId === version.id && r.kind === 'approve')
  const approvedRequest = mine.find((r) => r.status === 'approved')
  return {
    versionNo: version.versionNo,
    status: version.status,
    author: userRef(users, version.createdBy),
    approvedBy: (approvedRequest?.reviewers ?? [])
      .filter((r) => r.decision === 'approved')
      .map((r) => userRef(users, r.userId)),
    approvedAt: version.approvedAt?.toISOString() ?? null,
    rejectionReasons: mine.flatMap((r) =>
      r.reviewers.flatMap((x) => (x.decision === 'rejected' && x.comment ? [x.comment] : [])),
    ),
    createdAt: version.createdAt.toISOString(),
  }
}

function paginate<T>(all: readonly T[], page: number, limit: number) {
  const pageCount = Math.max(1, Math.ceil(all.length / limit))
  const current = Math.min(Math.max(1, page), pageCount)
  return { page: current, slice: all.slice((current - 1) * limit, current * limit) }
}

/** ADR 조회(US3): 목록·상세·기술별 결정. */
@Injectable()
export class AdrQueries {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(GetArtifactQuery) private readonly artifact: GetArtifactQuery,
    @Inject(GetLinksQuery) private readonly links: GetLinksQuery,
    @Inject(AdrViews) private readonly views: AdrViews,
    @Inject(AdrCatalog) private readonly catalog: AdrCatalog,
    @Inject(TechnologyService) private readonly technologies: TechnologyService,
    @Inject(SystemService) private readonly systems: SystemService,
    @Inject(ADR_REPOSITORY) private readonly adrs: AdrRepository,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(Database) private readonly db: Database,
  ) {}

  /** 목록(FR-019·FR-020). 검색어는 ID·제목·본문(배경·대안 이름·결정 이유) 커널 평문에 맞춘다. */
  async search(actor: Subject, filter: AdrListFilter) {
    const listed = await this.catalog.collect(actor, {
      status: filter.status === 'proposal' ? 'draft' : filter.status,
      divisionAnyOf: filter.division ? [filter.division, 'COMMON'] : undefined,
      termIds: filter.termId ? [filter.termId] : undefined,
      tags: filter.tag ? [filter.tag] : undefined,
      includeDeprecated: filter.includeRetired ?? false,
      q: filter.q?.trim() || undefined,
      project: filter.project,
    })
    const rowOf = await this.catalog.rowLookup(listed.map((i) => i.code))
    const all = await this.narrow(listed, rowOf, filter)
    const { page, slice } = paginate(all, filter.page, filter.limit)
    return { total: all.length, page, limit: filter.limit, items: await this.summaries(slice, rowOf) }
  }

  async detail(actor: Subject, code: string): Promise<AdrDetailView> {
    const { artifact, versions } = await this.views.load(actor, code)
    const s = artifact.snapshot
    const meta = await this.artifact.execute(actor, code)
    const approvedVisible = versions.find((v) => v.versionNo === s.approvedVersionNo)
    const current = approvedVisible ?? versions[versions.length - 1] ?? artifact.latest
    const [view, requests, links, row] = await Promise.all([
      this.views.build(actor, artifact, current),
      this.reviews.requests(versions.map((v) => v.id)),
      this.links.execute(actor, code),
      this.adrs.adr(s.id),
    ])
    if (!row) throw new DomainError('not-found', 'ADR 없음')
    const users = await this.reader.users([
      ...versions.map((v) => v.createdBy),
      ...requests.flatMap((r) => r.reviewers.map((x) => x.userId)),
    ])
    const openDraft = versions.find((v) => !v.approvedAt && v.versionNo > (s.approvedVersionNo ?? 0))
    return {
      code: s.code,
      area: row.architectArea,
      owner: meta.owner,
      project: meta.project,
      lifecycle: s.lifecycle,
      supersededBy: row.supersededByArtifactId ? await this.reader.codeOf(row.supersededByArtifactId) : null,
      supersededByOthers: await this.supersededByThis(s.id),
      current: view,
      openDraftVersionNo: approvedVisible && openDraft ? openDraft.versionNo : null,
      versions: versions.map((v) => historyOf(v, requests, users)),
      referencedBy: links.downstream,
      terms: meta.terms,
      tags: meta.tags,
      etag: meta.etag,
    }
  }

  /** 이 기술을 다룬 결정(FR-025): 볼 수 있는 승인 ADR(대체·폐기 포함, 구분 표시) */
  async technologyDecisions(actor: Subject, technologyId: string): Promise<AdrSummaryView[]> {
    const codes = await this.catalog.codesWith('technology', technologyId, true)
    const matched = (await this.catalog.approvedCollected(actor)).filter((i) => codes.has(i.code))
    return this.summaries(matched, await this.catalog.rowLookup(matched.map((i) => i.code)))
  }

  /**
   * 여러 기술의 "이 기술을 다룬 결정" 건수(FR-025, 기준선 상세·기술 기준표의 링크용).
   * 볼 수 있는 승인 ADR(대체·폐기 포함)만 센다. 0건인 기술은 결과에서 뺀다.
   */
  async technologyDecisionCounts(
    actor: Subject,
    technologyIds: readonly string[],
  ): Promise<Record<string, number>> {
    const ids = [...new Set(technologyIds)].slice(0, TECHNOLOGY_COUNT_MAX)
    if (ids.length === 0) return {}
    const visible = new Set((await this.catalog.approvedCollected(actor)).map((i) => i.code))
    const counts: Record<string, number> = {}
    for (const id of ids) {
      const codes = await this.catalog.codesWith('technology', id, true)
      const count = [...codes].filter((code) => visible.has(code)).length
      if (count > 0) counts[id] = count
    }
    return counts
  }

  private async narrow(items: ListItem[], rowOf: RowOf, filter: AdrListFilter): Promise<ListItem[]> {
    let all = items
    if (filter.area) all = all.filter((i) => rowOf(i.code)?.architectArea === filter.area)
    if (filter.technologyId) {
      const codes = await this.catalog.codesWith('technology', filter.technologyId)
      all = all.filter((i) => codes.has(i.code))
    }
    if (filter.systemId) {
      const codes = await this.catalog.codesWith('system', filter.systemId)
      all = all.filter((i) => codes.has(i.code))
    }
    if (filter.status === 'proposal') {
      const proposals = await this.catalog.proposalCodes(all, rowOf)
      all = all.filter((i) => proposals.has(i.code))
    }
    return all
  }

  private async supersededByThis(artifactId: string): Promise<{ code: string; title: string }[]> {
    const rows = await this.db.client.adr.findMany({
      where: { supersededByArtifactId: artifactId },
      select: { artifact: { select: { code: true, approvedTitle: true, searchTitle: true } } },
    })
    return rows.map((x) => ({
      code: x.artifact.code,
      title: x.artifact.approvedTitle ?? x.artifact.searchTitle,
    }))
  }

  private async summaries(items: readonly ListItem[], rowOf: RowOf): Promise<AdrSummaryView[]> {
    const loaded = await Promise.all(items.map((i) => this.reader.unchecked(i.code)))
    const bodies = loaded.map(({ artifact }) => parseBody((artifact.approved ?? artifact.latest).body))
    const techs = await this.technologies.resolve(bodies.flatMap((b) => b.technologyIds))
    const systems = await this.systems.resolve(bodies.flatMap((b) => b.systemIds))
    const supersededCodes = new Map<string, string | null>()
    for (const item of items) {
      const id = rowOf(item.code)?.supersededByArtifactId
      supersededCodes.set(item.code, id ? await this.reader.codeOf(id) : null)
    }
    const refs = (ids: readonly string[], resolved: ReadonlyMap<string, Ref>): Ref[] =>
      ids.map((id) => ({ id: resolved.get(id)?.id ?? id, name: resolved.get(id)?.name ?? '' }))
    return items.map((item, index) => {
      const body = bodies[index] ?? parseBody(loaded[index]?.artifact.latest.body)
      const option = body.options.find((o) => o.no === body.decision?.optionNo)
      const supersededBy = supersededCodes.get(item.code) ?? null
      return {
        code: item.code,
        title: item.title,
        status: supersededBy ? 'superseded_by' : item.status,
        supersededBy,
        architectArea: rowOf(item.code)?.architectArea ?? 'TA',
        scope: scopeFrom(item.divisions.map((d) => d.code)),
        decision: option?.name ?? null,
        systems: refs(body.systemIds, systems),
        technologies: refs(body.technologyIds, techs),
        needsReview: item.needsReview,
        hasException: Boolean(body.exception),
        project: item.project,
        updatedAt: item.updatedAt,
      }
    })
  }
}
