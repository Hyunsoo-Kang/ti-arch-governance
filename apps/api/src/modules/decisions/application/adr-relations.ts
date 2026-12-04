import { isSuperseded } from '../domain/supersede.js'
import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { ArtifactReader } from '../../artifacts/index.js'
import { buildGraph, type GraphEdge, type GraphNode } from '../domain/graph.js'
import { AdrCatalog, type ListItem } from './adr-catalog.js'
import { AdrQueries } from './adr-queries.js'
import { AdrReferences } from './adr-references.js'
import { ADR_REPOSITORY, type AdrRepository } from './adr.repository.js'
import { AdrViews } from './adr-views.js'

export type TimelineKind = 'approved' | 'superseded' | 'deprecated'

export interface TimelineEvent {
  at: string
  kind: TimelineKind
  code: string
  title: string
  /** 승인 사건의 버전 */
  versionNo: number | null
  /** 대체한 ADR 코드 */
  by: string | null
}

// 같은 시각이면 승인 → 대체 → 폐기 순(대체는 대체한 ADR의 승인과 같은 시각에 일어난다)
const TIMELINE_RANK: Readonly<Record<TimelineKind, number>> = { approved: 0, superseded: 1, deprecated: 2 }

/** ADR 관계 보기(FR-026)와 타임라인(FR-027) */
@Injectable()
export class AdrRelations {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(AdrQueries) private readonly queries: AdrQueries,
    @Inject(AdrViews) private readonly views: AdrViews,
    @Inject(AdrCatalog) private readonly catalog: AdrCatalog,
    @Inject(AdrReferences) private readonly references: AdrReferences,
    @Inject(ADR_REPOSITORY) private readonly adrs: AdrRepository,
    @Inject(Database) private readonly db: Database,
  ) {}

  /** 중심 ADR의 대체 사슬·근거·같은 기술 승인 ADR(D12). 볼 수 없는 사슬 노드는 가린다 */
  async graph(actor: Subject, code: string): Promise<{ nodes: GraphNode[]; edges: GraphEdge[] }> {
    const detail = await this.queries.detail(actor, code)
    const items = await this.catalog.collect(actor, { includeDeprecated: true })
    const rowOf = await this.catalog.rowLookup(items.map((i) => i.code))
    const visible = new Map(
      items.map((i) => [
        i.code,
        { title: i.title, status: isSuperseded(rowOf(i.code)) ? 'superseded_by' : i.status },
      ]),
    )
    const approved = new Set(items.filter((i) => i.approvedVersionNo !== null).map((i) => i.code))
    const updated = new Map(items.map((i) => [i.code, i.updatedAt]))
    const related = new Set<string>()
    for (const technology of detail.current.technologies)
      for (const other of await this.catalog.codesWith('technology', technology.id, true))
        if (other !== code && approved.has(other)) related.add(other)
    return buildGraph({
      focus: code,
      chain: await this.references.supersedeChain(),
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
   * 시스템 또는 기술 하나를 다룬, 볼 수 있는 ADR의 승인·대체·폐기 사건을 시간순으로.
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
    const codes = await this.catalog.codesWith(target.systemId ? 'system' : 'technology', id, true)
    const items = (await this.catalog.approvedCollected(actor)).filter((i) => codes.has(i.code))
    const events: TimelineEvent[] = []
    for (const item of items) events.push(...(await this.eventsOf(actor, item)))
    return events.sort(
      (a, b) =>
        a.at.localeCompare(b.at) ||
        TIMELINE_RANK[a.kind] - TIMELINE_RANK[b.kind] ||
        a.code.localeCompare(b.code),
    )
  }

  private async eventsOf(actor: Subject, item: ListItem): Promise<TimelineEvent[]> {
    const { artifact, versions } = await this.views.load(actor, item.code)
    const approvals = versions.flatMap((v): TimelineEvent[] =>
      v.approvedAt
        ? [
            {
              at: v.approvedAt.toISOString(),
              kind: 'approved',
              code: item.code,
              title: v.title,
              versionNo: v.versionNo,
              by: null,
            },
          ]
        : [],
    )
    const retirement = await this.retirementOf(artifact.snapshot, item)
    return retirement ? [...approvals, retirement] : approvals
  }

  private async retirementOf(
    snapshot: { id: string; lifecycle: string },
    item: ListItem,
  ): Promise<TimelineEvent | null> {
    const row = await this.adrs.adr(snapshot.id)
    const byCode = row?.supersededByArtifactId ? await this.reader.codeOf(row.supersededByArtifactId) : null
    const event = (at: Date, kind: TimelineKind, by: string | null): TimelineEvent => ({
      at: at.toISOString(),
      kind,
      code: item.code,
      title: item.title,
      versionNo: null,
      by,
    })
    if (byCode) {
      const by = await this.reader.unchecked(byCode)
      const at = by.artifact.approved?.approvedAt
      return at ? event(at, 'superseded', by.artifact.snapshot.code) : null
    }
    if (snapshot.lifecycle !== 'deprecated') return null
    const entry = await this.db.client.auditEntry.findFirst({
      where: { action: 'artifact.deprecated', targetId: item.code },
      orderBy: { id: 'desc' },
      select: { occurredAt: true },
    })
    return entry ? event(entry.occurredAt, 'deprecated', null) : null
  }
}
