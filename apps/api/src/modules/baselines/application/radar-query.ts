import { scopeClients } from '../../../shared/scope/document-scope.js'
import { randomUUID } from 'node:crypto'
import { Inject, Injectable } from '@nestjs/common'
import {
  canExport,
  type ArchitectArea,
  type DivisionCode,
  type Subject,
} from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { kstToday } from '../../../shared/time/date.js'
import { AuditRecorder } from '../../audit/index.js'
import { ArtifactReader, formatCitation, userRef, type UserRefView } from '../../artifacts/index.js'
import { type RelationView, TechnologyService } from '../../taxonomy/index.js'
import { intelKey, TechIntelReader, type TechIntelView } from '../../tech-intel/index.js'
import { LEVELS, type Level, parseBody, scopeDivisions } from '../domain/baseline-body.js'
import { buildRadar, type RadarEntry, type RadarSource } from '../domain/radar.js'
import { CategoryCatalog, type CategoryRef, type SpecView, specViews } from './category-catalog.js'

export interface RadarEntryView extends Omit<
  RadarEntry,
  'technologyId' | 'categoryId' | 'specs' | 'minVersion'
> {
  technology: { id: string; name: string; aliases: string[]; relations: RelationView[] }
  specs: SpecView[]
  /** 043 공식 동향(최신 릴리스·최소 버전의 지원 종료·취약점). 출처를 모르는 기술은 null */
  intel: TechIntelView | null
}

export interface RadarView {
  /** 소분류 행. 대분류(`category.parent`) 순서 → 소분류 순서로 정렬된다 */
  categories: {
    category: CategoryRef
    cells: Record<Level, RadarEntryView[]>
  }[]
}

export interface RadarFilter {
  area?: ArchitectArea | undefined
  division?: DivisionCode | undefined
  /** 고르면 그 고객사 맥락(053): 고객사 부문 + 전사 공통 + 그 고객사 기준선, 고객사 항목이 앞선다 */
  clientId?: string | undefined
}

/** 기술 기준표(US4, B8)와 반출(FR-027). 노출 범위는 서버에서 계산한다. */
@Injectable()
export class RadarQuery {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(TechnologyService) private readonly technologies: TechnologyService,
    @Inject(AuditRecorder) private readonly audit: AuditRecorder,
    @Inject(Database) private readonly db: Database,
    @Inject(CategoryCatalog) private readonly catalog: CategoryCatalog,
    @Inject(TechIntelReader) private readonly intel: TechIntelReader,
  ) {}

  async radar(actor: Subject, input: RadarFilter): Promise<RadarView> {
    const filter = await this.withClientDivision(input)
    const sources = await this.sources(actor, filter)
    const items = sources.flatMap((s) => s.source.items)
    const techs = await this.technologies.resolve(items.map((i) => i.technologyId))
    const entries = buildRadar(
      sources.map((s) => s.source),
      {
        division: filter.division ?? null,
        clientIds: filter.clientId ? [filter.clientId] : [],
        resolve: (id) => techs.get(id)?.id ?? id,
        today: kstToday(),
      },
    )
    const [catalog, relations, intel] = await Promise.all([
      this.catalog.load(),
      this.technologies.relationsOf([...new Set(entries.map((e) => e.technologyId))]),
      this.intel.summaries(entries),
    ])
    const rows = new Map<string, { category: CategoryRef; cells: Record<Level, RadarEntryView[]> }>()
    for (const { technologyId, categoryId, specs, minVersion, ...entry } of entries) {
      const tech = techs.get(technologyId)
      const category = catalog.resolve(categoryId, tech?.defaultCategoryId)
      const row = rows.get(category.id) ?? {
        category,
        cells: Object.fromEntries(LEVELS.map((level) => [level, [] as RadarEntryView[]])) as Record<
          Level,
          RadarEntryView[]
        >,
      }
      row.cells[entry.level].push({
        ...entry,
        specs: specViews(specs),
        intel: intel.get(intelKey(technologyId, minVersion)) ?? null,
        technology: {
          id: technologyId,
          name: tech?.name ?? '',
          aliases: tech?.aliases ?? [],
          relations: relations.get(technologyId) ?? [],
        },
      })
      rows.set(category.id, row)
    }
    const sorted = [...rows.values()].sort((a, b) => {
      const [ap, ac] = catalog.order(a.category.id)
      const [bp, bc] = catalog.order(b.category.id)
      return ap - bp || ac - bc || a.category.label.localeCompare(b.category.label, 'ko')
    })
    for (const row of sorted)
      for (const level of LEVELS)
        row.cells[level].sort((x, y) => x.technology.name.localeCompare(y.technology.name, 'ko'))
    return { categories: sorted }
  }

  async export(
    actor: Subject,
    input:
      | { kind: 'radar'; area?: ArchitectArea; division?: DivisionCode }
      | { kind: 'baseline'; baselineCode: string; versionNo: number },
  ): Promise<{ exportId: string; exportedAt: string; exporter: UserRefView }> {
    // 반출 권한(FR-027): 아키텍트·플랫폼 관리자가 볼 수 있는 범위를 반출한다
    if (!canExport(actor)) throw new DomainError('forbidden', '반출 권한 없음')
    let citations: string[]
    if (input.kind === 'radar') {
      const sources = await this.sources(actor, { area: input.area, division: input.division })
      citations = sources.map((s) => formatCitation(s.source.code, s.source.versionNo))
    } else {
      const { artifact, versions } = await this.reader.visible(actor, input.baselineCode)
      const version = versions.find((v) => v.versionNo === input.versionNo)
      if (artifact.snapshot.type !== 'BSL' || !version?.approvedAt)
        throw new DomainError('not-found', '기준선 없음')
      citations = [formatCitation(input.baselineCode, input.versionNo)]
    }
    const exportId = randomUUID()
    const exportedAt = new Date()
    await this.audit.record({
      action: 'baseline.exported',
      targetType: 'export',
      targetId: exportId,
      after: {
        exportId,
        kind: input.kind,
        scope:
          input.kind === 'radar'
            ? { area: input.area ?? null, division: input.division ?? null }
            : { baselineCode: input.baselineCode, versionNo: input.versionNo },
        citations,
      },
    })
    const users = await this.reader.users([actor.userId])
    return { exportId, exportedAt: exportedAt.toISOString(), exporter: userRef(users, actor.userId) }
  }

  /** 고객사를 고르면 부문은 그 고객사 부문으로 맞춘다(고객사는 부문을 옮기지 않는다). 없는 고객사는 404 */
  private async withClientDivision(filter: RadarFilter): Promise<RadarFilter> {
    if (!filter.clientId) return filter
    const client = await this.db.client.client.findUnique({
      where: { id: filter.clientId },
      select: { division: { select: { code: true } } },
    })
    if (!client) throw new DomainError('not-found', '고객사 없음')
    return { ...filter, division: client.division.code as DivisionCode }
  }

  /** 볼 수 있는 승인·활성 기준선의 최신 승인본(부문을 고르면 전사 공통 + 그 부문, 고객사 기준선은 고른 고객사 것만). */
  private async sources(actor: Subject, filter: RadarFilter) {
    const rows = await this.db.client.artifact.findMany({
      where: {
        type: 'BSL',
        lifecycle: 'active',
        approvedVersionNo: { not: null },
        ...(filter.area ? { architectArea: filter.area } : {}),
      },
      select: { code: true },
    })
    const visible = await this.reader.approvedVisible(
      actor,
      rows.map((r) => r.code),
    )
    const bases = await this.reader.outgoing(
      visible.map((v) => v.approved.id),
      'extends',
    )
    const baseOf = new Map(bases.map((b) => [b.fromVersionId, b.toCode]))
    return visible.flatMap(({ artifact, approved }) => {
      const body = parseBody(approved.body)
      const scope = scopeDivisions(body.scope)
      const clientIds = scopeClients(body.scope)
      if (filter.division && !scope.includes('COMMON') && !scope.includes(filter.division)) return []
      if (
        filter.division &&
        clientIds.length > 0 &&
        !(filter.clientId && clientIds.includes(filter.clientId))
      )
        return []
      const source: RadarSource = {
        code: artifact.snapshot.code,
        versionNo: approved.versionNo,
        name: approved.title,
        scope,
        clientIds,
        needsReview: approved.needsReviewSince !== null,
        baseCode: baseOf.get(approved.id) ?? null,
        items: body.items,
      }
      return [{ source }]
    })
  }
}
