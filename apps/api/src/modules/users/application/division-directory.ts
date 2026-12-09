import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import type { DivisionView } from './user-view.js'

/**
 * 부문(division) 조회의 공개 창구. division·app_user 표는 이 모듈 것이므로 다른 모듈(advisor·taxonomy 등)은 표를
 * 직접 읽지 않고 여기서 평범한 값으로 받는다.
 */
@Injectable()
export class DivisionDirectory {
  constructor(@Inject(Database) private readonly db: Database) {}

  async idOf(code: string): Promise<string | null> {
    const row = await this.db.client.division.findUnique({ where: { code }, select: { id: true } })
    return row?.id ?? null
  }

  /** 부문 목록(정렬 순서). codes가 null이면 전부 */
  list(codes: readonly string[] | null = null): Promise<DivisionView[]> {
    return this.db.client.division.findMany({
      where: codes ? { code: { in: [...codes] } } : {},
      orderBy: { sortOrder: 'asc' },
      select: { id: true, code: true, name: true },
    })
  }

  listOrgUnits() {
    return this.db.client.orgUnit.findMany({
      orderBy: { sortOrder: 'asc' },
      select: {
        code: true,
        name: true,
        teams: { orderBy: { sortOrder: 'asc' }, select: { code: true, name: true } },
      },
    })
  }

  async codesOf(ids: readonly string[]): Promise<string[]> {
    if (ids.length === 0) return []
    const rows = await this.db.client.division.findMany({
      where: { id: { in: [...ids] } },
      select: { code: true },
    })
    return rows.map((r) => r.code)
  }
}
