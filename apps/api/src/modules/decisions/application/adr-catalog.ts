import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea, Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { ArtifactReader, ListArtifactsQuery } from '../../artifacts/index.js'
import { ArchitectDirectory } from '../../users/index.js'
import { ADR_REPOSITORY, type AdrRepository, type AdrRow } from './adr.repository.js'

const BATCH = 100
const MAX_ROUNDS = 50
const APPROVED_SEARCH_MAX = 200

export type ListItem = Awaited<ReturnType<ListArtifactsQuery['execute']>>['items'][number]
export type ListFilter = Omit<Parameters<ListArtifactsQuery['execute']>[1], 'type' | 'cursor' | 'limit'>
export type RowOf = (code: string) => AdrRow | undefined
export type Linked = 'technology' | 'system'

const LINK_TABLES: Readonly<Record<Linked, { catalog: string; join: string; column: string }>> = {
  technology: { catalog: 'technology', join: 'adr_technology x', column: 'x.technology_id' },
  system: { catalog: 'system', join: 'adr_system x', column: 'x.system_id' },
}

/** ADR 조회 공용: 볼 수 있는 목록 전체, 모듈 행 찾기, 기술·시스템으로 찾기, 승인본 후보 */
@Injectable()
export class AdrCatalog {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(ListArtifactsQuery) private readonly list: ListArtifactsQuery,
    @Inject(ArchitectDirectory) private readonly architects: ArchitectDirectory,
    @Inject(ADR_REPOSITORY) private readonly adrs: AdrRepository,
    @Inject(Database) private readonly db: Database,
  ) {}

  async collect(actor: Subject, filter: ListFilter): Promise<ListItem[]> {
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

  async approvedCollected(actor: Subject): Promise<ListItem[]> {
    return (await this.collect(actor, { includeDeprecated: true })).filter(
      (i) => i.approvedVersionNo !== null,
    )
  }

  async rowLookup(codes: readonly string[]): Promise<RowOf> {
    const idOf = await this.idMap(codes)
    const rows = await this.adrs.adrs([...idOf.values()])
    return (code) => rows.get(idOf.get(code) ?? '')
  }

  /**
   * 대표 버전(승인본, 없으면 최신)의 관련 기술·시스템으로 맞는 ADR code. 병합된 기술·시스템도 따라간다.
   * approvedOnly면 승인본만 본다(기술별 결정).
   */
  async codesWith(kind: Linked, id: string, approvedOnly = false): Promise<Set<string>> {
    const table = LINK_TABLES[kind]
    const merged = await this.db.client.$queryRawUnsafe<{ id: string }[]>(
      `SELECT id FROM "${table.catalog}" WHERE id = $1::uuid OR merged_into_id = $1::uuid`,
      id,
    )
    const ids = merged.map((r) => r.id)
    if (ids.length === 0) return new Set()
    const version = approvedOnly
      ? 'v.version_no = a.approved_version_no'
      : 'v.version_no = COALESCE(a.approved_version_no, a.latest_version_no)'
    const rows = await this.db.client.$queryRawUnsafe<{ code: string }[]>(
      `SELECT DISTINCT a.code FROM ${table.join}
       JOIN artifact_version v ON v.id = x.version_id
       JOIN artifact a ON a.id = v.artifact_id AND ${version}
       WHERE ${table.column} = ANY($1::uuid[])`,
      ids,
    )
    return new Set(rows.map((r) => r.code))
  }

  /** 제안: 승인본이 없고 담당자가 그 영역·범위 아키텍트가 아닌 ADR */
  async proposalCodes(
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

  async versionOf(actor: Subject, code: string, versionNo: number) {
    const { artifact, versions } = await this.reader.visible(actor, code)
    const version = versions.find((v) => v.versionNo === versionNo)
    if (artifact.snapshot.type !== 'ADR' || !version) throw new DomainError('not-found', 'ADR 없음')
    return version
  }

  async approvedOf(actor: Subject, type: 'PRN' | 'BSL' | 'ADR', q: string | undefined) {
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
      take: APPROVED_SEARCH_MAX,
    })
    return this.reader.approvedVisible(
      actor,
      rows.map((r) => r.code),
    )
  }

  private async idMap(codes: readonly string[]): Promise<Map<string, string>> {
    if (codes.length === 0) return new Map()
    const rows = await this.db.client.artifact.findMany({
      where: { code: { in: [...codes] } },
      select: { id: true, code: true },
    })
    return new Map(rows.map((r) => [r.code, r.id]))
  }
}
