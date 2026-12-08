import { Inject, Injectable } from '@nestjs/common'
import { type DivisionCode, seesDivision, type Subject } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { BaselineConformance, levelKey, type VersionLevel } from '../../baselines/index.js'
import { intelKey, TechIntelReader } from '../../tech-intel/index.js'
import { componentFlags } from '../domain/flags.js'
import { type InstallRow, groupUsage, type UsageInstall } from '../domain/usage.js'

export interface StackUsageView {
  /** 읽은 시스템 수(볼 수 있는 부문의, 서버 구성이 있는 시스템) */
  systems: number
  technologies: {
    technology: { id: string; name: string }
    /** 이 기술을 쓰는 시스템 수 */
    systems: number
    /** 위반이거나 지원 종료(임박)·취약점이 있는 설치가 있다 */
    flagged: boolean
    installs: (UsageInstall & {
      baseline: VersionLevel | null
      eol: { cycle: string; eolFrom: string | null; state: string } | null
      vulnerabilities: number
      violation: boolean
      flagged: boolean
    })[]
  }[]
}

/**
 * 049 기술 레이더: 시스템 서버 구성(045)에 깔린 기술을 기술별로 모은다.
 * 설치마다 그 시스템 부문의 기준선 수준과 지원 종료·취약점(043)을 붙인다. 볼 수 있는 부문의 시스템만
 */
@Injectable()
export class StackUsageQuery {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(TechIntelReader) private readonly intel: TechIntelReader,
    @Inject(BaselineConformance) private readonly baselines: BaselineConformance,
  ) {}

  async usage(actor: Subject, filter: { division?: DivisionCode | undefined }): Promise<StackUsageView> {
    const rows = await this.db.client.systemComponent.findMany({
      where: {
        server: {
          system: {
            active: true,
            mergedIntoId: null,
            ...(filter.division ? { division: { code: filter.division } } : {}),
          },
        },
      },
      select: {
        version: true,
        technology: { select: { id: true, name: true } },
        server: {
          select: {
            count: true,
            environment: true,
            system: {
              select: {
                id: true,
                name: true,
                clientId: true,
                division: { select: { code: true, name: true } },
              },
            },
          },
        },
      },
    })
    const visible: InstallRow[] = rows
      .filter((r) => seesDivision(actor, r.server.system.division.code as DivisionCode))
      .map((r) => ({
        technology: r.technology,
        version: r.version,
        system: { id: r.server.system.id, name: r.server.system.name, division: r.server.system.division },
        servers: r.server.count,
        environment: r.server.environment,
      }))
    const grouped = groupUsage(visible)
    const installs = grouped.flatMap((g) => g.installs)
    const intel = await this.intel.summaries(
      installs.map((i) => ({ technologyId: i.technologyId, minVersion: i.version })),
    )
    // 판정 맥락 = 시스템 부문 + 고객사(053)
    const clientOf = new Map(rows.map((r) => [r.server.system.id, r.server.system.clientId ?? '']))
    const contextOf = (i: (typeof installs)[number]) =>
      `${i.system.division.code}|${clientOf.get(i.system.id) ?? ''}`
    const levels = new Map<string, VersionLevel>()
    for (const context of new Set(installs.map(contextOf))) {
      const [code = 'COMMON', clientId = ''] = context.split('|')
      const atContext = await this.baselines.levelsAt({
        divisionCode: code as DivisionCode,
        clientIds: clientId ? [clientId] : [],
        pairs: installs
          .filter((i) => contextOf(i) === context)
          .map((i) => ({ technologyId: i.technologyId, version: i.version })),
      })
      for (const [key, level] of atContext) levels.set(`${context}|${key}`, level)
    }
    const technologies = grouped.map((g) => {
      const list = g.installs.map((i) => {
        const signals = {
          intel: intel.get(intelKey(i.technologyId, i.version)) ?? null,
          baseline: levels.get(`${contextOf(i)}|${levelKey(i.technologyId, i.version)}`) ?? null,
        }
        return {
          ...i,
          baseline: signals.baseline,
          eol: signals.intel?.cycle
            ? {
                cycle: signals.intel.cycle.name,
                eolFrom: signals.intel.cycle.eolFrom,
                state: signals.intel.cycle.state,
              }
            : null,
          vulnerabilities: signals.intel?.vulnerabilities.total ?? 0,
          ...componentFlags(signals),
        }
      })
      return {
        technology: g.technology,
        systems: g.systems,
        flagged: list.some((i) => i.flagged),
        installs: list,
      }
    })
    return {
      systems: new Set(visible.map((v) => v.system.id)).size,
      technologies: technologies.sort(
        (a, b) => Number(b.flagged) - Number(a.flagged) || b.systems - a.systems,
      ),
    }
  }
}
