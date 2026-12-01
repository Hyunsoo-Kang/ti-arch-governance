import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea, DivisionCode, Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import {
  ArtifactReader,
  formatCitation,
  GetArtifactQuery,
  GetLinksQuery,
  type LinkView,
  ListArtifactsQuery,
  userRef,
  type UserRefView,
  type VersionStatus,
  type ProjectRefView,
} from '../../artifacts/index.js'
import { BaselineConformance, type CitableItem } from '../../baselines/index.js'
import { REVIEW_REPOSITORY, type ReviewRepository } from '../../reviews/index.js'
import { SystemService, TechnologyService } from '../../taxonomy/index.js'
import { ArchitectDirectory } from '../../users/index.js'
import { type AdrScope, parseBody } from '../domain/adr-body.js'
import { buildGraph, type GraphEdge, type GraphNode } from '../domain/graph.js'
import { checkSupersedes } from '../domain/supersede.js'
import { ADR_REPOSITORY, type AdrRepository } from './adr.repository.js'
import { AdrViews, type AdrVersionView, type Ref } from './adr-views.js'
import { AdrWriter } from './adr-writer.js'

const BATCH = 100
const MAX_ROUNDS = 50
/** 건수를 한 번에 묻는 기술 수 상한(기준선 하나의 항목 수 수준) */
export const TECHNOLOGY_COUNT_MAX = 100
const CANDIDATES = 20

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
  /** 007: `{부문}/{코드}` 또는 none */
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

export interface GroundCandidate {
  citation: string
  code: string
  versionNo: number
  name: string
  kind: 'principle' | 'baseline'
  items: CitableItem[]
}

type ListItem = Awaited<ReturnType<ListArtifactsQuery['execute']>>['items'][number]

export interface TimelineEvent {
  at: string
  kind: 'approved' | 'superseded' | 'deprecated'
  code: string
  title: string
  /** 승인 사건의 버전 */
  versionNo: number | null
  /** 대체한 ADR 코드 */
  by: string | null
}

function scopeOf(codes: readonly DivisionCode[]): AdrScope {
  return codes.includes('COMMON') || codes.length === 0
    ? { kind: 'common' }
    : { kind: 'divisions', codes: [...codes].sort() }
}

/** ADR 조회(US3): 목록·상세·후보·기술별 결정. */
@Injectable()
export class AdrQueries {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(ListArtifactsQuery) private readonly list: ListArtifactsQuery,
    @Inject(GetArtifactQuery) private readonly artifact: GetArtifactQuery,
    @Inject(GetLinksQuery) private readonly links: GetLinksQuery,
    @Inject(AdrViews) private readonly views: AdrViews,
    @Inject(AdrWriter) private readonly writer: AdrWriter,
    @Inject(BaselineConformance) private readonly conformance: BaselineConformance,
    @Inject(TechnologyService) private readonly technologies: TechnologyService,
    @Inject(SystemService) private readonly systems: SystemService,
    @Inject(ArchitectDirectory) private readonly architects: ArchitectDirectory,
    @Inject(ADR_REPOSITORY) private readonly adrs: AdrRepository,
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    @Inject(Database) private readonly db: Database,
  ) {}

  /** 목록(FR-019·FR-020). 검색어는 ID·제목·본문(배경·대안 이름·결정 이유) 커널 평문에 맞춘다. */
  async search(actor: Subject, filter: AdrListFilter) {
    let all = await this.collect(actor, {
      status: filter.status === 'proposal' ? 'draft' : filter.status,
      divisionAnyOf: filter.division ? [filter.division, 'COMMON'] : undefined,
      termIds: filter.termId ? [filter.termId] : undefined,
      tags: filter.tag ? [filter.tag] : undefined,
      includeDeprecated: filter.includeRetired ?? false,
      q: filter.q?.trim() || undefined,
      project: filter.project,
    })
    const rows = await this.adrs.adrs(await this.idsOf(all.map((i) => i.code)))
    const idOf = await this.idMap(all.map((i) => i.code))
    const rowOf = (code: string) => rows.get(idOf.get(code) ?? '')
    if (filter.area) all = all.filter((i) => rowOf(i.code)?.architectArea === filter.area)
    if (filter.technologyId) {
      const codes = await this.codesWith('technology', filter.technologyId)
      all = all.filter((i) => codes.has(i.code))
    }
    if (filter.systemId) {
      const codes = await this.codesWith('system', filter.systemId)
      all = all.filter((i) => codes.has(i.code))
    }
    if (filter.status === 'proposal') {
      const proposals = await this.proposalCodes(all, rowOf)
      all = all.filter((i) => proposals.has(i.code))
    }
    const pageCount = Math.max(1, Math.ceil(all.length / filter.limit))
    const page = Math.min(Math.max(1, filter.page), pageCount)
    const slice = all.slice((page - 1) * filter.limit, page * filter.limit)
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
    const supersededByOthers = await this.db.client.adr.findMany({
      where: { supersededByArtifactId: s.id },
      select: { artifact: { select: { code: true, approvedTitle: true, searchTitle: true } } },
    })
    return {
      code: s.code,
      area: row.architectArea,
      owner: meta.owner,
      project: meta.project,
      lifecycle: s.lifecycle,
      supersededBy: row.supersededByArtifactId ? await this.reader.codeOf(row.supersededByArtifactId) : null,
      supersededByOthers: supersededByOthers.map((x) => ({
        code: x.artifact.code,
        title: x.artifact.approvedTitle ?? x.artifact.searchTitle,
      })),
      current: view,
      openDraftVersionNo: approvedVisible && openDraft ? openDraft.versionNo : null,
      versions: versions.map((v) => {
        const mine = requests.filter((r) => r.versionId === v.id && r.kind === 'approve')
        const approvedRequest = mine.find((r) => r.status === 'approved')
        return {
          versionNo: v.versionNo,
          status: v.status,
          author: userRef(users, v.createdBy),
          approvedBy: (approvedRequest?.reviewers ?? [])
            .filter((r) => r.decision === 'approved')
            .map((r) => userRef(users, r.userId)),
          approvedAt: v.approvedAt?.toISOString() ?? null,
          rejectionReasons: mine.flatMap((r) =>
            r.reviewers.flatMap((x) => (x.decision === 'rejected' && x.comment ? [x.comment] : [])),
          ),
          createdAt: v.createdAt.toISOString(),
        }
      }),
      referencedBy: links.downstream,
      terms: meta.terms,
      tags: meta.tags,
      etag: meta.etag,
    }
  }

  /** 근거 후보(FR-006): 볼 수 있는 승인 원칙 버전, 승인 기준선 버전과 그 유효 항목(상속은 실제 보유 기준선 인용) */
  async groundsCandidates(
    actor: Subject,
    code: string,
    versionNo: number,
    q: string | undefined,
    kind: 'principle' | 'baseline' | undefined,
  ): Promise<GroundCandidate[]> {
    await this.versionOf(actor, code, versionNo)
    const kinds = kind ? [kind] : (['principle', 'baseline'] as const)
    const result: GroundCandidate[] = []
    for (const k of kinds) {
      const approved = await this.approvedOf(actor, k === 'principle' ? 'PRN' : 'BSL', q)
      for (const { artifact, approved: version } of approved.slice(0, CANDIDATES))
        result.push({
          citation: formatCitation(artifact.snapshot.code, version.versionNo),
          code: artifact.snapshot.code,
          versionNo: version.versionNo,
          name: version.title,
          kind: k,
          items:
            k === 'baseline'
              ? await this.conformance.citableItems(artifact.snapshot.code, version.versionNo)
              : [],
        })
    }
    return result
  }

  /** 대체할 ADR 후보(FR-016): 볼 수 있는 승인·활성 ADR 중 자기·이미 대체됨·순환 제외 */
  async supersedeCandidates(actor: Subject, code: string, versionNo: number, q: string | undefined) {
    await this.versionOf(actor, code, versionNo)
    const approved = await this.approvedOf(actor, 'ADR', q)
    const rows = await this.adrs.adrs(approved.map((a) => a.artifact.snapshot.id))
    const chain = await this.writer.supersedeChain()
    return approved
      .filter(({ artifact }) => {
        const target = {
          code: artifact.snapshot.code,
          approved: true,
          superseded: Boolean(rows.get(artifact.snapshot.id)?.supersededByArtifactId),
        }
        try {
          checkSupersedes(code, [target], (c) => chain.get(c) ?? [])
          return true
        } catch {
          return false
        }
      })
      .slice(0, CANDIDATES)
      .map(({ artifact, approved: version }) => ({
        code: artifact.snapshot.code,
        versionNo: version.versionNo,
        title: version.title,
        citation: formatCitation(artifact.snapshot.code, version.versionNo),
      }))
  }

  /** 이 기술을 다룬 결정(FR-025): 볼 수 있는 승인 ADR(대체·폐기 포함, 구분 표시) */
  async technologyDecisions(actor: Subject, technologyId: string): Promise<AdrSummaryView[]> {
    const codes = await this.codesWith('technology', technologyId, true)
    const items = await this.collect(actor, { includeDeprecated: true })
    const matched = items.filter((i) => codes.has(i.code) && i.approvedVersionNo !== null)
    const rows = await this.adrs.adrs(await this.idsOf(matched.map((i) => i.code)))
    const idOf = await this.idMap(matched.map((i) => i.code))
    return this.summaries(matched, (code) => rows.get(idOf.get(code) ?? ''))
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
    const visible = new Set(
      (await this.collect(actor, { includeDeprecated: true }))
        .filter((i) => i.approvedVersionNo !== null)
        .map((i) => i.code),
    )
    const counts: Record<string, number> = {}
    for (const id of ids) {
      const count = [...(await this.codesWith('technology', id, true))].filter((code) =>
        visible.has(code),
      ).length
      if (count > 0) counts[id] = count
    }
    return counts
  }

  /** 관계 보기(FR-026, D12): 중심 ADR의 대체 사슬·근거·같은 기술 승인 ADR. 볼 수 없는 사슬 노드는 가린다 */
  async graph(actor: Subject, code: string): Promise<{ nodes: GraphNode[]; edges: GraphEdge[] }> {
    const detail = await this.detail(actor, code)
    const items = await this.collect(actor, { includeDeprecated: true })
    const rows = await this.adrs.adrs(await this.idsOf(items.map((i) => i.code)))
    const idOf = await this.idMap(items.map((i) => i.code))
    const visible = new Map(
      items.map((i) => [
        i.code,
        {
          title: i.title,
          status: rows.get(idOf.get(i.code) ?? '')?.supersededByArtifactId ? 'superseded_by' : i.status,
        },
      ]),
    )
    const approved = new Set(items.filter((i) => i.approvedVersionNo !== null).map((i) => i.code))
    const updated = new Map(items.map((i) => [i.code, i.updatedAt]))
    const related = new Set<string>()
    for (const technology of detail.current.technologies)
      for (const other of await this.codesWith('technology', technology.id, true))
        if (other !== code && approved.has(other)) related.add(other)
    return buildGraph({
      focus: code,
      chain: await this.writer.supersedeChain(),
      visible,
      grounds: detail.current.grounds.map((g) => ({
        id: g.citation,
        kind: g.kind,
        title: g.technology ?? g.name,
        status: g.level ?? g.state,
      })),
      related: [...related].sort((a, b) => (updated.get(b) ?? '').localeCompare(updated.get(a) ?? '')),
    })
  }

  /**
   * 타임라인(FR-027): 시스템 또는 기술 하나를 다룬, 볼 수 있는 ADR의 승인·대체·폐기 사건을 시간순으로.
   * 대체되면 폐기도 함께 일어나므로 대체 사건만 남긴다.
   */
  async timeline(
    actor: Subject,
    target: { systemId?: string | undefined; technologyId?: string | undefined },
  ): Promise<TimelineEvent[]> {
    const id = target.systemId ?? target.technologyId
    if (!id || (target.systemId && target.technologyId))
      throw new DomainError('validation', '타임라인 대상', {
        errors: [{ field: 'systemId', message: '시스템이나 기술 하나를 고르세요' }],
      })
    const codes = await this.codesWith(target.systemId ? 'system' : 'technology', id, true)
    const items = (await this.collect(actor, { includeDeprecated: true })).filter(
      (i) => codes.has(i.code) && i.approvedVersionNo !== null,
    )
    const events: TimelineEvent[] = []
    for (const item of items) {
      const { artifact, versions } = await this.views.load(actor, item.code)
      for (const v of versions)
        if (v.approvedAt)
          events.push({
            at: v.approvedAt.toISOString(),
            kind: 'approved',
            code: item.code,
            title: v.title,
            versionNo: v.versionNo,
            by: null,
          })
      const row = await this.adrs.adr(artifact.snapshot.id)
      const byCode = row?.supersededByArtifactId ? await this.reader.codeOf(row.supersededByArtifactId) : null
      if (byCode) {
        const by = await this.reader.unchecked(byCode)
        const at = by.artifact.approved?.approvedAt
        if (at)
          events.push({
            at: at.toISOString(),
            kind: 'superseded',
            code: item.code,
            title: item.title,
            versionNo: null,
            by: by.artifact.snapshot.code,
          })
      } else if (artifact.snapshot.lifecycle === 'deprecated') {
        const entry = await this.db.client.auditEntry.findFirst({
          where: { action: 'artifact.deprecated', targetId: item.code },
          orderBy: { id: 'desc' },
          select: { occurredAt: true },
        })
        if (entry)
          events.push({
            at: entry.occurredAt.toISOString(),
            kind: 'deprecated',
            code: item.code,
            title: item.title,
            versionNo: null,
            by: null,
          })
      }
    }
    // 같은 시각이면 승인 → 대체 → 폐기 순(대체는 대체한 ADR의 승인과 같은 시각에 일어난다)
    const rank = { approved: 0, superseded: 1, deprecated: 2 } as const
    return events.sort(
      (a, b) => a.at.localeCompare(b.at) || rank[a.kind] - rank[b.kind] || a.code.localeCompare(b.code),
    )
  }

  private async summaries(
    items: readonly ListItem[],
    rowOf: (
      code: string,
    ) => { architectArea: ArchitectArea; supersededByArtifactId: string | null } | undefined,
  ): Promise<AdrSummaryView[]> {
    const loaded = await Promise.all(items.map((i) => this.reader.unchecked(i.code)))
    const bodies = loaded.map(({ artifact }) => {
      const version = artifact.approved ?? artifact.latest
      return parseBody(version.body)
    })
    const techs = await this.technologies.resolve(bodies.flatMap((b) => b.technologyIds))
    const systems = await this.systems.resolve(bodies.flatMap((b) => b.systemIds))
    const supersededCodes = new Map<string, string | null>()
    for (const item of items) {
      const id = rowOf(item.code)?.supersededByArtifactId
      supersededCodes.set(item.code, id ? await this.reader.codeOf(id) : null)
    }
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
        scope: scopeOf(item.divisions.map((d) => d.code)),
        decision: option?.name ?? null,
        systems: body.systemIds.map((id) => ({
          id: systems.get(id)?.id ?? id,
          name: systems.get(id)?.name ?? '',
        })),
        technologies: body.technologyIds.map((id) => ({
          id: techs.get(id)?.id ?? id,
          name: techs.get(id)?.name ?? '',
        })),
        needsReview: item.needsReview,
        hasException: Boolean(body.exception),
        project: item.project,
        updatedAt: item.updatedAt,
      }
    })
  }

  private async collect(
    actor: Subject,
    filter: Omit<Parameters<ListArtifactsQuery['execute']>[1], 'type' | 'cursor' | 'limit'>,
  ): Promise<ListItem[]> {
    const all: ListItem[] = []
    let cursor: string | undefined
    for (let round = 0; round < MAX_ROUNDS; round++) {
      const batch = await this.list.execute(actor, { ...filter, type: 'ADR', cursor, limit: BATCH })
      all.push(...batch.items)
      if (!batch.nextCursor) break
      cursor = batch.nextCursor
    }
    return all
  }

  private async idMap(codes: readonly string[]): Promise<Map<string, string>> {
    if (codes.length === 0) return new Map()
    const rows = await this.db.client.artifact.findMany({
      where: { code: { in: [...codes] } },
      select: { id: true, code: true },
    })
    return new Map(rows.map((r) => [r.code, r.id]))
  }

  private async idsOf(codes: readonly string[]): Promise<string[]> {
    return [...(await this.idMap(codes)).values()]
  }

  /**
   * 대표 버전(승인본, 없으면 최신)의 관련 기술·시스템으로 맞는 ADR code. 병합된 기술·시스템도 따라간다.
   * approvedOnly면 승인본만 본다(기술별 결정).
   */
  private async codesWith(
    kind: 'technology' | 'system',
    id: string,
    approvedOnly = false,
  ): Promise<Set<string>> {
    const table = kind === 'technology' ? 'technology' : 'system'
    const merged = await this.db.client.$queryRawUnsafe<{ id: string }[]>(
      `SELECT id FROM "${table}" WHERE id = $1::uuid OR merged_into_id = $1::uuid`,
      id,
    )
    const ids = merged.map((r) => r.id)
    if (ids.length === 0) return new Set()
    const version = approvedOnly
      ? 'v.version_no = a.approved_version_no'
      : 'v.version_no = COALESCE(a.approved_version_no, a.latest_version_no)'
    const join = kind === 'technology' ? 'adr_technology x' : 'adr_system x'
    const column = kind === 'technology' ? 'x.technology_id' : 'x.system_id'
    const rows = await this.db.client.$queryRawUnsafe<{ code: string }[]>(
      `SELECT DISTINCT a.code FROM ${join}
       JOIN artifact_version v ON v.id = x.version_id
       JOIN artifact a ON a.id = v.artifact_id AND ${version}
       WHERE ${column} = ANY($1::uuid[])`,
      ids,
    )
    return new Set(rows.map((r) => r.code))
  }

  /** 제안: 승인본이 없고 담당자가 그 영역·범위 아키텍트가 아닌 ADR */
  private async proposalCodes(
    items: readonly ListItem[],
    rowOf: (code: string) => { architectArea: ArchitectArea } | undefined,
  ): Promise<Set<string>> {
    const result = new Set<string>()
    const owners = await this.db.client.artifact.findMany({
      where: { code: { in: items.map((i) => i.code) } },
      select: { code: true, ownerId: true },
    })
    const ownerOf = new Map(owners.map((o) => [o.code, o.ownerId]))
    for (const item of items) {
      const area = rowOf(item.code)?.architectArea
      if (!area || item.approvedVersionNo !== null) continue
      const architects = await this.architects.architects(
        area,
        item.divisions.map((d) => d.code),
      )
      if (!architects.some((a) => a.userId === ownerOf.get(item.code))) result.add(item.code)
    }
    return result
  }

  private async versionOf(actor: Subject, code: string, versionNo: number) {
    const { artifact, versions } = await this.reader.visible(actor, code)
    const version = versions.find((v) => v.versionNo === versionNo)
    if (artifact.snapshot.type !== 'ADR' || !version) throw new DomainError('not-found', 'ADR 없음')
    return version
  }

  private async approvedOf(actor: Subject, type: 'PRN' | 'BSL' | 'ADR', q: string | undefined) {
    const term = q?.trim()
    const rows = await this.db.client.artifact.findMany({
      where: {
        type,
        lifecycle: 'active',
        approvedVersionNo: { not: null },
        ...(term
          ? {
              OR: [
                { code: { contains: term, mode: 'insensitive' } },
                { approvedTitle: { contains: term, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      select: { code: true },
      orderBy: { code: 'asc' },
      take: 200,
    })
    return this.reader.approvedVisible(
      actor,
      rows.map((r) => r.code),
    )
  }
}
