import { Inject, Injectable } from '@nestjs/common'
import type { DivisionCode } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { BaselineConformance, levelKey } from '../../baselines/index.js'
import { type BaselineFinding, BaselineViolationSource } from '../../tech-intel/index.js'
import { isViolationLevel } from '../domain/flags.js'

/** 시스템마다 깔린 버전을 그 부문 기준선에 비춰 금지·퇴출 예정인 것(045). 기술 동향 배치가 웹훅 카드에 함께 싣는다 */
@Injectable()
export class StackViolations extends BaselineViolationSource {
  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(BaselineConformance) private readonly baselines: BaselineConformance,
  ) {
    super()
  }

  async findings(): Promise<BaselineFinding[]> {
    const rows = await this.db.client.systemComponent.findMany({
      where: { server: { system: { active: true, mergedIntoId: null } } },
      select: {
        version: true,
        technology: { select: { id: true, name: true } },
        server: {
          select: {
            system: {
              select: { id: true, name: true, clientId: true, division: { select: { code: true } } },
            },
          },
        },
      },
    })
    // 판정 맥락 = 시스템 부문 + 고객사(053)
    const byContext = new Map<string, typeof rows>()
    for (const row of rows) {
      const key = `${row.server.system.division.code}|${row.server.system.clientId ?? ''}`
      byContext.set(key, [...(byContext.get(key) ?? []), row])
    }
    const result: BaselineFinding[] = []
    const seen = new Set<string>()
    for (const [key, list] of byContext) {
      const [code = 'COMMON', clientId = ''] = key.split('|')
      const levels = await this.baselines.levelsAt({
        divisionCode: code as DivisionCode,
        clientIds: clientId ? [clientId] : [],
        pairs: list.map((r) => ({ technologyId: r.technology.id, version: r.version })),
      })
      for (const r of list) {
        const rule = levels.get(levelKey(r.technology.id, r.version))
        if (!rule || !isViolationLevel(rule.level)) continue
        const system = r.server.system
        const key = `${system.id}|${r.technology.id}|${r.version}`
        if (seen.has(key)) continue
        seen.add(key)
        result.push({
          kind: 'baseline',
          technologyId: r.technology.id,
          technology: r.technology.name,
          version: r.version,
          level: rule.level,
          citation: rule.citation,
          versionLabel: rule.versionLabel,
          sunsetOn: rule.sunsetOn,
          systemId: system.id,
          system: system.name,
        })
      }
    }
    return result.sort(
      (a, b) => a.system.localeCompare(b.system, 'ko') || a.technology.localeCompare(b.technology),
    )
  }
}
