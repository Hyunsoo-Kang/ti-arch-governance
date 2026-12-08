import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea, DivisionCode } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'

export interface ArchitectEntry {
  userId: string
  name: string
  divisionCodes: DivisionCode[]
  /** 관리자 — 자기가 쓰거나 고친 버전도 검토·승인한다(2026-12-08 결정) */
  admin?: boolean
}

@Injectable()
export class ArchitectDirectory {
  constructor(@Inject(Database) private readonly db: Database) {}

  /**
   * 그 영역·부문 아키텍트. 활성 관리자는 모든 부문·영역의 아키텍트로 함께 센다(관리자는 모든 기능, withAdminReach와 같은
   * 규칙) — 검토자 후보·자격 유지·부문 덮개가 관리자를 받아들인다. 할 일을 뿌리는 알림처럼 관리자에게 보내지 않을 곳은
   * `admins: false`로 부른다.
   */
  async architects(
    area: ArchitectArea,
    divisions: readonly DivisionCode[],
    options: { admins?: boolean } = {},
  ): Promise<ArchitectEntry[]> {
    const rows = await this.db.client.roleAssignment.findMany({
      where: {
        role: 'architect',
        architectArea: area,
        revokedAt: null,
        division: { code: { in: [...divisions] } },
        user: { status: 'active' },
      },
      select: { userId: true, user: { select: { name: true } }, division: { select: { code: true } } },
      orderBy: [{ user: { name: 'asc' } }],
    })
    const byUser = new Map<string, ArchitectEntry>()
    for (const row of rows) {
      const entry = byUser.get(row.userId) ?? { userId: row.userId, name: row.user.name, divisionCodes: [] }
      if (row.division) entry.divisionCodes.push(row.division.code as DivisionCode)
      byUser.set(row.userId, entry)
    }
    if (options.admins !== false && divisions.length > 0) {
      const admins = await this.db.client.roleAssignment.findMany({
        where: { role: 'admin', revokedAt: null, user: { status: 'active' } },
        select: { userId: true, user: { select: { name: true } } },
        orderBy: [{ user: { name: 'asc' } }],
      })
      for (const row of admins) {
        const entry = byUser.get(row.userId) ?? { userId: row.userId, name: row.user.name, divisionCodes: [] }
        entry.divisionCodes = [...new Set([...entry.divisionCodes, ...divisions])]
        entry.admin = true
        byUser.set(row.userId, entry)
      }
    }
    return [...byUser.values()]
  }
}
