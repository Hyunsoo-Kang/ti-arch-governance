import { Inject, Injectable, Logger, Optional } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import { APP_CONFIG } from '../../../shared/config/config.module.js'
import { defaultFetcher } from '../../../shared/http/fetcher.js'
import type { AppConfig } from '../../../shared/config/config.schema.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { kstToday } from '../../../shared/time/date.js'
import { digestCard, type Finding, findingKey } from '../domain/digest.js'
import { cycleOf, eolState, latestRelease, matchEolProduct, pickOsvPackage } from '../domain/intel.js'
import { BaselineViolationSource } from './baseline-violations.port.js'
import { IntelSources } from './sources.js'

/** 한 번에 외부에 보내는 요청 수 — 공개 API에 예의를 지키면서 Vercel 함수 시간(300초) 안에 끝나게 */
const CONCURRENCY = 4

interface Target {
  id: string
  name: string
  aliases: string[]
  eolProduct: string | null
  osvPackage: string | null
  pinned: boolean
  /** 점검할 버전들: 승인된 기준선의 최소 버전과 시스템에 실제로 깔린 버전(045) */
  versions: string[]
  /** 버전 → 그 버전을 쓰는 시스템 이름들 */
  systems: Map<string, string[]>
}

export interface TechIntelRunResult {
  technologies: number
  linked: number
  failed: number
  findings: number
  /** 그중 기준선 위반(045) */
  violations: number
  notified: number
}

async function pool<T>(items: readonly T[], size: number, work: (item: T) => Promise<void>): Promise<void> {
  let next = 0
  const runners = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++]
      if (item !== undefined) await work(item)
    }
  })
  await Promise.all(runners)
}

const errorText = (cause: unknown): string =>
  (cause instanceof Error ? cause.message : String(cause)).slice(0, 300)

/**
 * 기술 동향 배치(043). 승인된 기준선에 올라 있는 기술마다 endoflife.date에서 릴리스·지원 종료를,
 * OSV.dev에서 허용 최소 버전의 취약점을 가져와 저장하고, 새 소식만 Google Chat 웹훅으로 한 장에 모아 보낸다
 */
@Injectable()
export class TechIntelSync {
  private readonly logger = new Logger('tech-intel')

  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(IntelSources) private readonly sources: IntelSources,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    @Optional()
    @Inject(BaselineViolationSource)
    private readonly violations: BaselineViolationSource | null = null,
  ) {}

  async run(now = new Date()): Promise<TechIntelRunResult> {
    const today = kstToday(now)
    const targets = await this.targets()
    const findings: Finding[] = []
    let failed = 0
    let linked = 0
    try {
      linked = await this.autoLink(targets)
    } catch (cause) {
      failed++
      this.logger.warn(`endoflife.date 제품 자동 연결 실패: ${errorText(cause)}`)
    }
    await pool(targets, CONCURRENCY, async (target) => {
      try {
        if (target.eolProduct) findings.push(...(await this.refreshReleases(target, today, now)))
        if (target.osvPackage)
          for (const version of target.versions)
            findings.push(...(await this.refreshVulnerabilities(target, target.osvPackage, version, now)))
      } catch (cause) {
        failed++
        this.logger.warn(`${target.name}: ${errorText(cause)}`)
      }
    })
    let violations = 0
    if (this.violations)
      try {
        const found = await this.violations.findings()
        violations = found.length
        findings.push(...found)
      } catch (cause) {
        failed++
        this.logger.warn(`기준선 위반 점검 실패: ${errorText(cause)}`)
      }
    const notified = await this.notify(findings, today)
    return { technologies: targets.length, linked, failed, findings: findings.length, violations, notified }
  }

  /** 승인·활성 기준선에 올라 있는 기술과 그 최소 버전들, 그리고 사용 중인 시스템에 깔린 기술과 그 버전들(045) */
  private async targets(): Promise<Target[]> {
    const rows = await this.db.client.$queryRaw<
      {
        id: string
        name: string
        aliases: string[]
        eolProduct: string | null
        osvPackage: string | null
        pinned: boolean
        version: string | null
        system: string | null
      }[]
    >`
      SELECT DISTINCT t.id, t.name, t.aliases, t.eol_product AS "eolProduct", t.osv_package AS "osvPackage",
        t.intel_pinned AS pinned, bi.min_version AS version, NULL::text AS system
      FROM baseline_item bi
      JOIN artifact_version v ON v.id = bi.version_id
      JOIN artifact a ON a.id = v.artifact_id AND v.version_no = a.approved_version_no AND a.lifecycle = 'active'
      JOIN technology t ON t.id = bi.technology_id AND t.active
      UNION
      SELECT DISTINCT t.id, t.name, t.aliases, t.eol_product, t.osv_package, t.intel_pinned, c.version, s.name
      FROM system_component c
      JOIN system_server sv ON sv.id = c.server_id
      JOIN system s ON s.id = sv.system_id AND s.active AND s.merged_into_id IS NULL
      JOIN technology t ON t.id = c.technology_id AND t.active`
    const byId = new Map<string, Target>()
    for (const { version, system, ...row } of rows) {
      const target = byId.get(row.id) ?? { ...row, versions: [], systems: new Map<string, string[]>() }
      if (version && !target.versions.includes(version)) target.versions.push(version)
      if (version && system) {
        const users = target.systems.get(version) ?? []
        if (!users.includes(system)) target.systems.set(version, [...users, system].sort())
      }
      byId.set(row.id, target)
    }
    return [...byId.values()]
  }

  /** 출처가 비어 있고 사람이 정하지 않은 기술은 이름·별칭으로 endoflife.date 제품을 찾아 잇는다 */
  private async autoLink(targets: Target[]): Promise<number> {
    const unlinked = targets.filter((t) => !t.pinned && !t.eolProduct)
    if (unlinked.length === 0) return 0
    const products = await this.sources.eolProducts()
    let linked = 0
    for (const target of unlinked) {
      const slug = matchEolProduct(target, products)
      if (!slug) continue
      await this.db.client.technology.update({ where: { id: target.id }, data: { eolProduct: slug } })
      target.eolProduct = slug
      linked++
    }
    return linked
  }

  private async refreshReleases(target: Target, today: string, now: Date): Promise<Finding[]> {
    const slug = target.eolProduct
    if (!slug) return []
    const previous = await this.db.client.technologyIntel.findUnique({ where: { technologyId: target.id } })
    let detail
    try {
      detail = await this.sources.eolProduct(slug)
    } catch (cause) {
      await this.db.client.technologyIntel.upsert({
        where: { technologyId: target.id },
        create: { technologyId: target.id, checkedAt: now, error: errorText(cause) },
        update: { checkedAt: now, error: errorText(cause) },
      })
      throw cause
    }
    const latest = latestRelease(detail.cycles)
    const data = {
      latestVersion: latest?.name ?? null,
      latestReleasedOn: latest?.date ? new Date(`${latest.date}T00:00:00Z`) : null,
      cycles: detail.cycles as unknown as Prisma.InputJsonValue,
      checkedAt: now,
      error: null,
    }
    await this.db.client.technologyIntel.upsert({
      where: { technologyId: target.id },
      create: { technologyId: target.id, ...data },
      update: data,
    })
    if (!target.pinned && !target.osvPackage) {
      const purl = pickOsvPackage(detail.identifiers)
      if (purl) {
        await this.db.client.technology.update({ where: { id: target.id }, data: { osvPackage: purl } })
        target.osvPackage = purl
      }
    }

    const findings: Finding[] = []
    // 처음 채울 때는 '새 릴리스'가 아니다 — 바뀌었을 때만
    if (latest && previous?.latestVersion && previous.latestVersion !== latest.name)
      findings.push({
        kind: 'release',
        technologyId: target.id,
        technology: target.name,
        latest: latest.name,
        date: latest.date,
        previous: previous.latestVersion,
      })
    for (const version of target.versions) {
      const cycle = cycleOf(version, detail.cycles)
      const state = eolState(cycle, today)
      if (cycle && (state === 'eol' || state === 'soon'))
        findings.push({
          kind: 'eol',
          technologyId: target.id,
          technology: target.name,
          version,
          cycle: cycle.name,
          eolFrom: cycle.eolFrom,
          state,
          systems: target.systems.get(version) ?? [],
        })
    }
    return findings
  }

  private async refreshVulnerabilities(
    target: Target,
    purl: string,
    version: string,
    now: Date,
  ): Promise<Finding[]> {
    const vulns = await this.sources.vulnerabilities(purl, version)
    await this.db.transaction(async () => {
      for (const v of vulns) {
        const row = {
          cve: v.cve,
          severity: v.severity,
          summary: v.summary,
          publishedAt: v.publishedAt ? new Date(v.publishedAt) : null,
          lastSeenAt: now,
        }
        await this.db.client.technologyVulnerability.upsert({
          where: { technologyId_version_osvId: { technologyId: target.id, version, osvId: v.id } },
          create: { technologyId: target.id, version, osvId: v.id, ...row },
          update: row,
        })
      }
      // 이번에 안 나온 것(철회·범위 수정)은 지운다
      await this.db.client.technologyVulnerability.deleteMany({
        where: { technologyId: target.id, version, lastSeenAt: { lt: now } },
      })
    })
    return vulns.map((v) => ({
      kind: 'vuln' as const,
      technologyId: target.id,
      technology: target.name,
      version,
      osvId: v.id,
      cve: v.cve,
      severity: v.severity,
      summary: v.summary,
      systems: target.systems.get(version) ?? [],
    }))
  }

  /**
   * 아직 알리지 않은 소식만 골라(알림 기록 선점) 한 장으로 보낸다. 선점은 INSERT 한 문장으로 먼저 커밋하고 웹훅은 커밋 뒤
   * 트랜잭션 밖에서 보낸다 — 트랜잭션 안에서 보내면 느린 웹훅이 트랜잭션 제한 시간을 넘겨 카드는 갔는데 선점만 되돌아가
   * 다음 실행에 같은 카드가 또 간다. 보내기가 실패하면 이번에 선점한 기록만 지워 다음 실행에 다시 보내고 실패를 알린다.
   * 웹훅이 없으면 기록하지 않는다 — 나중에 웹훅을 달면 그때 쌓인 소식이 간다
   */
  private async notify(findings: readonly Finding[], today: string): Promise<number> {
    const webhook = this.config.TECH_INTEL_WEBHOOK_URL
    if (!webhook || findings.length === 0) return 0
    const origin = this.config.ALLOWED_ORIGINS[0] ?? ''
    const claimed = await this.db.client.$queryRaw<{ technology_id: string; kind: string; key: string }[]>`
      INSERT INTO technology_intel_notice (technology_id, kind, key)
      SELECT * FROM unnest(
        ${findings.map((f) => f.technologyId)}::uuid[],
        ${findings.map((f) => f.kind)}::text[],
        ${findings.map(findingKey)}::text[])
      ON CONFLICT DO NOTHING RETURNING technology_id, kind, key`
    const claimedKeys = new Set(claimed.map((r) => `${r.technology_id}|${r.kind}|${r.key}`))
    // 한 번 돌 때 같은 소식이 두 번 나올 수 있다(같은 버전이 기준선 최소 버전이자 설치 버전) — 카드에는 한 번만
    const fresh = findings.filter((f) => claimedKeys.delete(`${f.technologyId}|${f.kind}|${findingKey(f)}`))
    if (fresh.length === 0) return 0
    try {
      const res = await defaultFetcher(webhook, {
        method: 'POST',
        headers: { 'content-type': 'application/json; charset=UTF-8' },
        body: JSON.stringify(digestCard(fresh, { origin, today })),
        signal: AbortSignal.timeout(15_000),
      })
      if (!res.ok) throw new Error(`웹훅 ${res.status}`)
    } catch (cause) {
      await this.db.client.$executeRaw`
        DELETE FROM technology_intel_notice
        WHERE (technology_id, kind, key) IN (
          SELECT * FROM unnest(
            ${claimed.map((r) => r.technology_id)}::uuid[],
            ${claimed.map((r) => r.kind)}::text[],
            ${claimed.map((r) => r.key)}::text[]))`
      throw cause
    }
    return fresh.length
  }
}
