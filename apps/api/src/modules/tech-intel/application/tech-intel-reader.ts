import { Inject, Injectable } from '@nestjs/common'
import { readList } from '../../../shared/json/stored.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { isoDay, kstToday } from '../../../shared/time/date.js'
import {
  cycleOf,
  type EolState,
  eolState,
  type ReleaseCycle,
  SEVERITIES,
  type Severity,
  severityOf,
  severityRank,
} from '../domain/intel.js'

/** 화면에 보이는 취약점 수 */
const SHOWN_VULNS = 5

export interface TechIntelView {
  eolProduct: string | null
  osvPackage: string | null
  pinned: boolean
  latestVersion: string | null
  latestReleasedOn: string | null
  checkedAt: string | null
  error: string | null
  /** 기준선 최소 버전이 속한 릴리스 주기와 그 지원 상태 */
  cycle: { name: string; eolFrom: string | null; state: EolState } | null
  vulnerabilities: {
    total: number
    bySeverity: Record<Severity | 'UNKNOWN', number>
    top: { osvId: string; cve: string | null; severity: Severity | null; summary: string }[]
  }
}

export const intelKey = (technologyId: string, minVersion: string | null): string =>
  `${technologyId}|${minVersion ?? ''}`

/** 기술 기준표에 붙일 동향 요약. (기술, 최소 버전)마다 하나. 아무것도 모르는 기술은 빠진다 */
@Injectable()
export class TechIntelReader {
  constructor(@Inject(Database) private readonly db: Database) {}

  async summaries(
    pairs: readonly { technologyId: string; minVersion: string | null }[],
  ): Promise<Map<string, TechIntelView>> {
    const ids = [...new Set(pairs.map((p) => p.technologyId))]
    if (ids.length === 0) return new Map()
    const [techs, vulns] = await Promise.all([
      this.db.client.technology.findMany({
        where: { id: { in: ids } },
        select: { id: true, eolProduct: true, osvPackage: true, intelPinned: true, intel: true },
      }),
      this.db.client.technologyVulnerability.findMany({
        where: { technologyId: { in: ids } },
        select: { technologyId: true, version: true, osvId: true, cve: true, severity: true, summary: true },
      }),
    ])
    const today = kstToday()
    const out = new Map<string, TechIntelView>()
    for (const { technologyId, minVersion } of pairs) {
      const tech = techs.find((t) => t.id === technologyId)
      if (!tech || (!tech.eolProduct && !tech.osvPackage && !tech.intel)) continue
      const cycles = readList<ReleaseCycle>(tech.intel?.cycles, '릴리스 주기')
      const cycle = minVersion ? cycleOf(minVersion, cycles) : null
      const mine = vulns
        .filter((v) => v.technologyId === technologyId && v.version === minVersion)
        .map((v) => ({ osvId: v.osvId, cve: v.cve, severity: severityOf(v.severity), summary: v.summary }))
        .sort((a, b) => severityRank(a.severity) - severityRank(b.severity))
      const bySeverity = Object.fromEntries([...SEVERITIES, 'UNKNOWN'].map((s) => [s, 0])) as Record<
        Severity | 'UNKNOWN',
        number
      >
      for (const v of mine) bySeverity[v.severity ?? 'UNKNOWN']++
      out.set(intelKey(technologyId, minVersion), {
        eolProduct: tech.eolProduct,
        osvPackage: tech.osvPackage,
        pinned: tech.intelPinned,
        latestVersion: tech.intel?.latestVersion ?? null,
        latestReleasedOn: isoDay(tech.intel?.latestReleasedOn),
        checkedAt: tech.intel?.checkedAt.toISOString() ?? null,
        error: tech.intel?.error ?? null,
        cycle: cycle ? { name: cycle.name, eolFrom: cycle.eolFrom, state: eolState(cycle, today) } : null,
        vulnerabilities: { total: mine.length, bySeverity, top: mine.slice(0, SHOWN_VULNS) },
      })
    }
    return out
  }
}
