import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'

/** 부문별 외부 전송 정책(FR-010, data-model AiDivisionPolicy). 행이 없으면 허용, 전사 공통은 정책 대상이 아니다 */
export interface TransferGate {
  blocked(divisionCodes: readonly string[]): boolean
}

@Injectable()
export class TransferPolicy {
  constructor(@Inject(Database) private readonly db: Database) {}

  /** 요청 하나 동안 쓰는 판정(요청 시작 때 한 번 읽는다) */
  async load(): Promise<TransferGate> {
    const rows = await this.db.client.aiDivisionPolicy.findMany({
      where: { externalTransfer: false },
      select: { division: { select: { code: true } } },
    })
    const blocked = new Set(rows.map((r) => r.division.code))
    return { blocked: (codes) => codes.some((c) => c !== 'COMMON' && blocked.has(c)) }
  }
}
