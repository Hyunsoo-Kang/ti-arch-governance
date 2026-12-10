import { listScope } from '../../../shared/scope/document-scope.js'
import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea, DivisionCode, Subject } from '../../../shared/authz/index.js'
import {
  ArtifactReader,
  GetArtifactQuery,
  GetLinksQuery,
  type LinkView,
  ListArtifactsQuery,
  type UserRefView,
  type VersionStatus,
} from '../../artifacts/index.js'
import { type PrincipleScope } from '../domain/principle-body.js'
import type { ProjectRefView } from '../../taxonomy/index.js'
import {
  REVIEW_REPOSITORY,
  type ReviewRepository,
  versionHistoryOf,
  type VersionHistoryView,
} from '../../reviews/index.js'
import { PRINCIPLE_REPOSITORY, type PrincipleRepository } from './principle.repository.js'
import { PrincipleViews, type PrincipleVersionView } from './principle-views.js'

const BATCH = 100
const MAX_ROUNDS = 50

export interface PrincipleListFilter {
  area?: ArchitectArea | undefined
  status?: VersionStatus | undefined
  division?: DivisionCode | undefined
  /** 그 고객사 범위 문서만(053) */
  clientId?: string | undefined
  /** 067 `{부문}/{코드}` 또는 none */
  project?: string | undefined
  termIds?: string[] | undefined
  tags?: string[] | undefined
  q?: string | undefined
  includeDeprecated?: boolean | undefined
  page: number
  limit: number
}

export interface PrincipleSummaryView {
  code: string
  area: ArchitectArea
  name: string
  status: VersionStatus
  versionNo: number
  hasOpenDraft: boolean
  scope: PrincipleScope
  needsReview: boolean
  terms: { id: string; scheme: string; code: string; label: string; active: boolean }[]
  tags: { id: string; name: string }[]
  project: ProjectRefView | null
  updatedAt: string
}

export type PrincipleHistoryView = VersionHistoryView

export interface PrincipleDetailView {
  code: string
  area: ArchitectArea
  owner: UserRefView
  lifecycle: 'active' | 'deprecated'
  replacedBy: string | null
  current: PrincipleVersionView
  openDraftVersionNo: number | null
  versions: PrincipleHistoryView[]
  referencedBy: LinkView[]
  terms: { id: string; scheme: string; code: string; label: string; active: boolean }[]
  tags: { id: string; name: string }[]
  catalogRank: number | null
  project: ProjectRefView | null
  etag: string
}

@Injectable()
export class PrincipleQueries {
  constructor(
    @Inject(ListArtifactsQuery) private readonly list: ListArtifactsQuery,
    @Inject(GetArtifactQuery) private readonly artifact: GetArtifactQuery,
    @Inject(GetLinksQuery) private readonly links: GetLinksQuery,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(PrincipleViews) private readonly views: PrincipleViews,
    @Inject(PRINCIPLE_REPOSITORY) private readonly principles: PrincipleRepository,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
  ) {}

  async search(
    actor: Subject,
    filter: PrincipleListFilter,
  ): Promise<{ items: PrincipleSummaryView[]; total: number; page: number; limit: number }> {
    const all: Awaited<ReturnType<ListArtifactsQuery['execute']>>['items'] = []
    let cursor: string | undefined
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const batch = await this.list.execute(actor, {
        type: 'PRN',
        architectArea: filter.area,
        status: filter.status,
        divisionAnyOf: filter.division ? [filter.division, 'COMMON'] : undefined,
        clientId: filter.clientId,
        project: filter.project,
        termIds: filter.termIds,
        tags: filter.tags,
        q: filter.q,
        includeDeprecated: filter.includeDeprecated ?? false,
        cursor,
        limit: BATCH,
      })
      all.push(...batch.items)
      if (!batch.nextCursor) break
      cursor = batch.nextCursor
    }
    const pageCount = Math.max(1, Math.ceil(all.length / filter.limit))
    const page = Math.min(Math.max(1, filter.page), pageCount)
    return {
      total: all.length,
      page,
      limit: filter.limit,
      items: all.slice((page - 1) * filter.limit, page * filter.limit).map((item) => ({
        code: item.code,
        area: item.architectArea as ArchitectArea,
        name: item.title,
        status: item.status,
        versionNo: item.latestVersionNo,
        hasOpenDraft: item.approvedVersionNo !== null && item.latestVersionNo > item.approvedVersionNo,
        scope: listScope(
          item.divisions.map((d) => d.code),
          item.clients.map((c) => c.id),
        ),
        needsReview: item.needsReview,
        terms: item.terms,
        tags: item.tags,
        project: item.project,
        updatedAt: item.updatedAt,
      })),
    }
  }

  async detail(actor: Subject, code: string): Promise<PrincipleDetailView> {
    const { artifact, versions } = await this.views.load(actor, code)
    const s = artifact.snapshot
    const meta = await this.artifact.execute(actor, code)
    const approvedVisible = versions.find((v) => v.versionNo === s.approvedVersionNo)
    const current = approvedVisible ?? versions[versions.length - 1] ?? artifact.latest
    const [view, requests, links, principle] = await Promise.all([
      this.views.build(actor, artifact, current),
      this.reviews.requests(versions.map((v) => v.id)),
      this.links.execute(actor, code),
      this.principles.principle(s.id),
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
      replacedBy: principle?.replacedByArtifactId
        ? await this.reader.codeOf(principle.replacedByArtifactId)
        : null,
      current: view,
      openDraftVersionNo: approvedVisible && openDraft ? openDraft.versionNo : null,
      versions: versions.map((v) => versionHistoryOf(v, requests, users)),
      referencedBy: links.downstream,
      terms: meta.terms,
      tags: meta.tags,
      catalogRank: principle?.catalogRank ?? null,
      project: meta.project,
      etag: meta.etag,
    }
  }
}
