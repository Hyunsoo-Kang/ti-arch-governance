import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea, DivisionCode, Subject } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { scopeFrom } from '../../../shared/scope/document-scope.js'
import {
  ArtifactReader,
  GetArtifactQuery,
  GetLinksQuery,
  type LinkView,
  ListArtifactsQuery,
  userRef,
  type UserRefView,
  type VersionStatus,
} from '../../artifacts/index.js'
import { REVIEW_REPOSITORY, type ReviewRepository, type ReviewRequestRow } from '../../reviews/index.js'
import { normalizeTechName } from '../../taxonomy/index.js'
import { type BaselineScope } from '../domain/baseline-body.js'
import { BASELINE_REPOSITORY, type BaselineRepository } from './baseline.repository.js'
import { BaselineViews, type BaselineVersionView } from './baseline-views.js'

const BATCH = 100
const MAX_ROUNDS = 50

export interface BaselineListFilter {
  area?: ArchitectArea | undefined
  status?: VersionStatus | undefined
  division?: DivisionCode | undefined
  termIds?: string[] | undefined
  tags?: string[] | undefined
  q?: string | undefined
  includeDeprecated?: boolean | undefined
  page: number
  limit: number
}

type Term = { id: string; scheme: string; code: string; label: string; active: boolean }

export interface BaselineSummaryView {
  code: string
  area: ArchitectArea
  name: string
  status: VersionStatus
  versionNo: number
  hasOpenDraft: boolean
  scope: BaselineScope
  itemCount: number
  needsReview: boolean
  terms: Term[]
  tags: { id: string; name: string }[]
  updatedAt: string
}

export interface BaselineHistoryView {
  versionNo: number
  status: VersionStatus
  author: UserRefView
  approvedBy: UserRefView[]
  approvedAt: string | null
  rejectionReasons: string[]
  createdAt: string
}

export interface BaselineDetailView {
  code: string
  area: ArchitectArea
  owner: UserRefView
  lifecycle: 'active' | 'deprecated'
  replacedBy: string | null
  current: BaselineVersionView
  openDraftVersionNo: number | null
  versions: BaselineHistoryView[]
  referencedBy: LinkView[]
  terms: Term[]
  tags: { id: string; name: string }[]
  etag: string
}

type ListItem = Awaited<ReturnType<ListArtifactsQuery['execute']>>['items'][number]
type Version = Awaited<ReturnType<ArtifactReader['visible']>>['versions'][number]

function summaryOf(item: ListItem, counts: ReadonlyMap<string, number>): BaselineSummaryView {
  return {
    code: item.code,
    area: item.architectArea as ArchitectArea,
    name: item.title,
    status: item.status,
    versionNo: item.latestVersionNo,
    hasOpenDraft: item.approvedVersionNo !== null && item.latestVersionNo > item.approvedVersionNo,
    scope: scopeFrom(item.divisions.map((d) => d.code)),
    itemCount: counts.get(item.code) ?? 0,
    needsReview: item.needsReview,
    terms: item.terms,
    tags: item.tags,
    updatedAt: item.updatedAt,
  }
}

type HistoryVersion = Pick<Version, 'id' | 'versionNo' | 'status' | 'createdBy' | 'approvedAt' | 'createdAt'>
type Users = Parameters<typeof userRef>[0]

function historyOf(
  version: HistoryVersion,
  requests: readonly ReviewRequestRow[],
  users: Users,
): BaselineHistoryView {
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

/** 기준선 조회(목록·상세). */
@Injectable()
export class BaselineQueries {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(ListArtifactsQuery) private readonly list: ListArtifactsQuery,
    @Inject(GetArtifactQuery) private readonly artifact: GetArtifactQuery,
    @Inject(GetLinksQuery) private readonly links: GetLinksQuery,
    @Inject(BaselineViews) private readonly views: BaselineViews,
    @Inject(BASELINE_REPOSITORY) private readonly baselines: BaselineRepository,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(Database) private readonly db: Database,
  ) {}

  /**
   * 목록(FR-017). 검색어는 ID·이름·개요(커널 평문)와 승인본 항목의 기술 이름·별칭에 맞춘다.
   * 기술 카테고리는 기준선에 붙은 분류나 항목 카테고리 중 하나라도 맞으면 된다.
   */
  async search(actor: Subject, filter: BaselineListFilter) {
    const base = {
      architectArea: filter.area,
      status: filter.status,
      divisionAnyOf: filter.division ? [filter.division, 'COMMON' as const] : undefined,
      tags: filter.tags,
      includeDeprecated: filter.includeDeprecated ?? false,
    }
    let all = await this.collect(actor, base)
    const q = filter.q?.trim()
    if (q) {
      const byText = new Set((await this.collect(actor, { ...base, q })).map((i) => i.code))
      const byItem = await this.codesWithTechnology(q)
      all = all.filter((i) => byText.has(i.code) || byItem.has(i.code))
    }
    if (filter.termIds?.length) {
      const wanted = new Set(filter.termIds)
      const byItem = await this.codesWithCategory(filter.termIds)
      all = all.filter((i) => byItem.has(i.code) || i.terms.some((t) => wanted.has(t.id)))
    }
    const counts = await this.itemCounts(all.map((i) => i.code))
    const pageCount = Math.max(1, Math.ceil(all.length / filter.limit))
    const page = Math.min(Math.max(1, filter.page), pageCount)
    return {
      total: all.length,
      page,
      limit: filter.limit,
      items: all.slice((page - 1) * filter.limit, page * filter.limit).map((item) => summaryOf(item, counts)),
    }
  }

  async detail(actor: Subject, code: string): Promise<BaselineDetailView> {
    const { artifact, versions } = await this.views.load(actor, code)
    const s = artifact.snapshot
    const meta = await this.artifact.execute(actor, code)
    const approvedVisible = versions.find((v) => v.versionNo === s.approvedVersionNo)
    const current = approvedVisible ?? versions[versions.length - 1] ?? artifact.latest
    const [view, requests, links, row] = await Promise.all([
      this.views.build(actor, artifact, current),
      this.reviews.requests(versions.map((v) => v.id)),
      this.links.execute(actor, code),
      this.baselines.baseline(s.id),
    ])
    const users = await this.reader.users([
      ...versions.map((v) => v.createdBy),
      ...requests.flatMap((r) => r.reviewers.map((x) => x.userId)),
    ])
    const openDraft = versions.find((v) => !v.approvedAt && v.versionNo > (s.approvedVersionNo ?? 0))
    return {
      code: s.code,
      area: s.architectArea as ArchitectArea,
      owner: meta.owner,
      lifecycle: s.lifecycle,
      replacedBy: row?.replacedByArtifactId ? await this.reader.codeOf(row.replacedByArtifactId) : null,
      current: view,
      openDraftVersionNo: approvedVisible && openDraft ? openDraft.versionNo : null,
      versions: versions.map((v) => historyOf(v, requests, users)),
      referencedBy: links.downstream,
      terms: meta.terms,
      tags: meta.tags,
      etag: meta.etag,
    }
  }

  private async collect(
    actor: Subject,
    filter: Omit<Parameters<ListArtifactsQuery['execute']>[1], 'type' | 'cursor' | 'limit'>,
  ): Promise<ListItem[]> {
    const all: ListItem[] = []
    let cursor: string | undefined
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const batch = await this.list.execute(actor, { ...filter, type: 'BSL', cursor, limit: BATCH })
      all.push(...batch.items)
      if (!batch.nextCursor) break
      cursor = batch.nextCursor
    }
    return all
  }

  /** 승인본 항목의 기술(병합 해석) 이름·별칭이 맞는 기준선 code. 초안 항목은 노출 범위가 달라 쓰지 않는다. */
  private async codesWithTechnology(q: string): Promise<Set<string>> {
    const key = `%${normalizeTechName(q)}%`
    const rows = await this.db.client.$queryRaw<{ code: string }[]>`
      SELECT DISTINCT a.code FROM baseline_item bi
      JOIN artifact_version v ON v.id = bi.version_id
      JOIN artifact a ON a.id = v.artifact_id AND v.version_no = a.approved_version_no
      JOIN technology t ON t.id = bi.technology_id
      LEFT JOIN technology m ON m.id = t.merged_into_id
      WHERE t.normalized_name LIKE ${key} OR array_to_string(t.normalized_aliases, ' ') LIKE ${key}
         OR m.normalized_name LIKE ${key} OR array_to_string(m.normalized_aliases, ' ') LIKE ${key}`
    return new Set(rows.map((r) => r.code))
  }

  /** 항목 카테고리로 거른다. 대분류를 고르면 그 아래 소분류를 모두 포함한다(FR-031). */
  private async codesWithCategory(termIds: readonly string[]): Promise<Set<string>> {
    const rows = await this.db.client.$queryRaw<{ code: string }[]>`
      SELECT DISTINCT a.code FROM baseline_item bi
      JOIN artifact_version v ON v.id = bi.version_id
      JOIN artifact a ON a.id = v.artifact_id AND v.version_no = COALESCE(a.approved_version_no, a.latest_version_no)
      WHERE bi.category_id = ANY(${[...termIds]}::uuid[])
         OR bi.category_id IN (SELECT id FROM taxonomy_term WHERE parent_id = ANY(${[...termIds]}::uuid[]))`
    return new Set(rows.map((r) => r.code))
  }

  /** 대표 버전(승인본, 없으면 최신)의 자기 항목 수 */
  private async itemCounts(codes: readonly string[]): Promise<Map<string, number>> {
    if (codes.length === 0) return new Map()
    const rows = await this.db.client.$queryRaw<{ code: string; count: bigint }[]>`
      SELECT a.code, COUNT(bi.item_no) AS count FROM artifact a
      JOIN artifact_version v ON v.artifact_id = a.id AND v.version_no = COALESCE(a.approved_version_no, a.latest_version_no)
      LEFT JOIN baseline_item bi ON bi.version_id = v.id
      WHERE a.code = ANY(${[...codes]}::text[])
      GROUP BY a.code`
    return new Map(rows.map((r) => [r.code, Number(r.count)]))
  }
}
