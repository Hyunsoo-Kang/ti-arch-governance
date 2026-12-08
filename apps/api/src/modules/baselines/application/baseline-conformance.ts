import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea, DivisionCode } from '../../../shared/authz/index.js'
import { orNullIfMissing } from '../../../shared/errors/missing.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { kstToday } from '../../../shared/time/date.js'
import { ArtifactReader } from '../../artifacts/index.js'
import { TechnologyService } from '../../taxonomy/index.js'
import { type Level, parseBody, scopeDivisions } from '../domain/baseline-body.js'
import { scopeClients } from '../../../shared/scope/document-scope.js'
import { type Conflict, type ConformanceSource, conformanceConflicts } from '../domain/conformance.js'
import { buildRadar } from '../domain/radar.js'
import { effectiveItems } from '../domain/effective-items.js'
import { containsVersion, rangeLabel } from '../domain/version-range.js'

export type { Conflict } from '../domain/conformance.js'

/** 설치 버전에 걸리는 기준선 항목(045) */
export interface VersionLevel {
  level: Level
  citation: string
  /** 기준선 이름 */
  baseline: string
  versionLabel: string
  sunsetOn: string | null
  sunsetPassed: boolean
  description: string
}

/** 고객사 항목이 먼저(053 좁은 범위 우선) — find가 첫 항목을 고른다 */
const clientFirst = <T extends { source: { client: boolean } }>(entries: T[]): T[] => [
  ...entries.filter((e) => e.source.client),
  ...entries.filter((e) => !e.source.client),
]

/** levelsAt 결과의 열쇠 */
export const levelKey = (technologyId: string, version: string): string => `${technologyId}@${version}`

/** 근거로 고를 수 있는 기준선 항목(상속 항목은 실제로 그 항목을 가진 기준선 버전으로 인용) */
export interface CitableItem {
  citation: string
  code: string
  versionNo: number
  itemNo: number
  technology: { id: string; name: string }
  level: Level
  versionLabel: string
  /** 퇴출 예정 기한(YYYY-MM-DD) */
  sunsetOn: string | null
}

/**
 * 다른 영역(ADR 등)이 쓰는 기준선 공개 서비스(004 research D6·D8). 기준선 본문 해석은 이 모듈만 한다.
 */
@Injectable()
export class BaselineConformance {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(TechnologyService) private readonly technologies: TechnologyService,
    @Inject(Database) private readonly db: Database,
  ) {}

  /** 적용 범위·기술 목록 → 금지·기한 지난 퇴출 예정 항목. 노출 범위와 무관하게 판정한다. */
  async check(input: {
    divisionCodes: readonly DivisionCode[]
    /** 판정 맥락의 고객사(053) — 그 고객사 기준선이 함께 적용되고 부문·공통 항목보다 앞선다 */
    clientIds?: readonly string[]
    technologyIds: readonly string[]
  }): Promise<Conflict[]> {
    if (input.technologyIds.length === 0) return []
    const sources = await this.sources()
    const techs = await this.technologies.resolve([
      ...input.technologyIds,
      ...sources.flatMap((s) => s.items.map((i) => i.technologyId)),
    ])
    return conformanceConflicts(sources, {
      divisions: input.divisionCodes,
      clientIds: input.clientIds ?? [],
      technologyIds: input.technologyIds,
      resolve: (id) => techs.get(id)?.id ?? id,
      today: kstToday(),
    })
  }

  /**
   * 부문(전사 공통 포함)에서 기술마다 유효한 기준선 수준(007 FR-003). 기술 기준표와 같은 규칙으로 고르고, 부문 항목이 공통 항목보다
   * 앞선다. 승인 기준선에 없는 기술은 빠진다.
   */
  async levels(input: {
    divisionCode: DivisionCode
    clientIds?: readonly string[]
    technologyIds: readonly string[]
  }): Promise<
    Map<
      string,
      {
        level: Level
        citation: string
        sunsetOn: string | null
        sunsetPassed: boolean
        versionLabel: string
        /** 항목이 버전 범위를 가진다 — 버전 없이 물으면 그 버전에만 맞는 판정일 수 있다 */
        ranged: boolean
      }
    >
  > {
    if (input.technologyIds.length === 0) return new Map()
    const sources = await this.sources()
    const techs = await this.technologies.resolve([
      ...input.technologyIds,
      ...sources.flatMap((s) => s.items.map((i) => i.technologyId)),
    ])
    const resolve = (id: string) => techs.get(id)?.id ?? id
    const today = kstToday()
    const own =
      input.divisionCode === 'COMMON'
        ? []
        : clientFirst(
            buildRadar(sources, {
              division: input.divisionCode,
              clientIds: input.clientIds ?? [],
              resolve,
              today,
            }),
          )
    const common = buildRadar(
      sources.filter((s) => s.scope.includes('COMMON')),
      { division: null, resolve, today },
    )
    const result = new Map<
      string,
      {
        level: Level
        citation: string
        sunsetOn: string | null
        sunsetPassed: boolean
        versionLabel: string
        ranged: boolean
      }
    >()
    for (const id of input.technologyIds) {
      const entry = [...own, ...common].find((e) => e.technologyId === resolve(id))
      if (!entry) continue
      result.set(id, {
        level: entry.level,
        citation: `${entry.source.code}@v${entry.source.versionNo} #${entry.source.itemNo}`,
        sunsetOn: entry.sunsetOn,
        sunsetPassed: entry.sunsetPassed,
        versionLabel: entry.versionLabel,
        ranged: entry.minVersion !== null || entry.maxVersion !== null,
      })
    }
    return result
  }

  /**
   * 부문에서 (기술, 설치 버전)마다 그 버전을 덮는 유효 기준선 항목(045). 부문 기준선이 재정의한 공통 항목은 빠지고, 부문 항목이
   * 공통 항목보다 앞선다. 어느 항목도 그 버전을 덮지 않으면 빠진다. 열쇠는 levelKey.
   */
  async levelsAt(input: {
    divisionCode: DivisionCode
    clientIds?: readonly string[]
    pairs: readonly { technologyId: string; version: string }[]
  }): Promise<Map<string, VersionLevel>> {
    const result = new Map<string, VersionLevel>()
    if (input.pairs.length === 0) return result
    const sources = await this.sources()
    const techs = await this.technologies.resolve([
      ...input.pairs.map((p) => p.technologyId),
      ...sources.flatMap((s) => s.items.map((i) => i.technologyId)),
    ])
    const resolve = (id: string) => techs.get(id)?.id ?? id
    const radar = buildRadar(
      input.divisionCode === 'COMMON' ? sources.filter((s) => s.scope.includes('COMMON')) : sources,
      {
        division: input.divisionCode === 'COMMON' ? null : input.divisionCode,
        clientIds: input.clientIds ?? [],
        resolve,
        today: kstToday(),
      },
    )
    const ranked = [
      ...radar.filter((e) => e.source.client),
      ...radar.filter((e) => !e.source.client && !e.source.scope.includes('COMMON')),
      ...radar.filter((e) => e.source.scope.includes('COMMON')),
    ]
    const descriptions = new Map<string, string>(
      sources.flatMap((s) =>
        s.items.map((i) => [`${s.code}@v${s.versionNo} #${i.no}`, i.description] as const),
      ),
    )
    for (const pair of input.pairs) {
      const entry = ranked.find(
        (e) =>
          e.technologyId === resolve(pair.technologyId) &&
          containsVersion({ min: e.minVersion, max: e.maxVersion }, pair.version),
      )
      if (!entry) continue
      const citation = `${entry.source.code}@v${entry.source.versionNo} #${entry.source.itemNo}`
      result.set(levelKey(pair.technologyId, pair.version), {
        level: entry.level,
        citation,
        baseline: entry.source.name,
        versionLabel: entry.versionLabel,
        sunsetOn: entry.sunsetOn,
        sunsetPassed: entry.sunsetPassed,
        description: descriptions.get(citation) ?? '',
      })
    }
    return result
  }

  /**
   * 기준선 버전의 유효 항목을 인용 가능한 형태로 돌려준다. 상속 항목은 기반 기준선 버전의 항목으로 인용한다.
   * 승인본이 아니면 빈 목록.
   */
  async citableItems(code: string, versionNo: number): Promise<CitableItem[]> {
    const { artifact, versions } = await this.reader.unchecked(code)
    const version = versions.find((v) => v.versionNo === versionNo)
    if (artifact.snapshot.type !== 'BSL' || !version?.approvedAt) return []
    const body = parseBody(version.body)
    const baseRef = (await this.reader.outgoing(version.id, 'extends'))[0] ?? null
    const base = baseRef
      ? (await this.reader.unchecked(baseRef.toCode)).versions.find(
          (v) => v.versionNo === baseRef.toVersionNo,
        )
      : undefined
    const baseItems = base ? parseBody(base.body).items : null
    const techs = await this.technologies.resolve(
      [...body.items, ...(baseItems ?? [])].map((i) => i.technologyId),
    )
    const resolve = (id: string) => techs.get(id)?.id ?? id
    return effectiveItems(baseItems, body.items, resolve).map(({ item, origin }) => {
      const holder =
        origin === 'inherited' && baseRef
          ? { code: baseRef.toCode, versionNo: baseRef.toVersionNo }
          : { code, versionNo }
      const tech = techs.get(item.technologyId)
      return {
        citation: `${holder.code}@v${holder.versionNo} #${item.no}`,
        code: holder.code,
        versionNo: holder.versionNo,
        itemNo: item.no,
        technology: { id: tech?.id ?? item.technologyId, name: tech?.name ?? '' },
        level: item.level,
        versionLabel: rangeLabel({ min: item.minVersion, max: item.maxVersion }),
        sunsetOn: item.sunsetOn ?? null,
      }
    })
  }

  /** 그 기준선 버전이 그 번호의 자기 항목을 가졌는지(근거 인용 검증) */
  async hasOwnItem(code: string, versionNo: number, itemNo: number): Promise<boolean> {
    const loaded = await orNullIfMissing(this.reader.unchecked(code))
    const version = loaded?.versions.find((v) => v.versionNo === versionNo)
    if (!loaded || loaded.artifact.snapshot.type !== 'BSL' || !version) return false
    return parseBody(version.body).items.some((i) => i.no === itemNo)
  }

  /** 활성·승인 기준선 전부의 최신 승인본(권한 무관) */
  private async sources(): Promise<ConformanceSource[]> {
    const rows = await this.db.client.artifact.findMany({
      where: { type: 'BSL', lifecycle: 'active', approvedVersionNo: { not: null } },
      select: { code: true },
    })
    const approved = await this.reader.approvedUnchecked(rows.map((r) => r.code))
    const bases = await this.reader.outgoing(
      approved.map((a) => a.approved.id),
      'extends',
    )
    const baseOf = new Map(bases.map((b) => [b.fromVersionId, b.toCode]))
    return approved.map(({ artifact, approved: version }) => {
      const body = parseBody(version.body)
      return {
        code: artifact.snapshot.code,
        versionNo: version.versionNo,
        name: version.title,
        scope: scopeDivisions(body.scope),
        clientIds: scopeClients(body.scope),
        needsReview: version.needsReviewSince !== null,
        baseCode: baseOf.get(version.id) ?? null,
        area: artifact.snapshot.architectArea as ArchitectArea,
        items: body.items,
      }
    })
  }
}
