import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import { isAdviceStage, type Stage, type StoredAdvice } from '../domain/advice.js'
import { normalizeAdvice } from '../domain/grounding.js'
import type { GapSource } from '../domain/knowledge-gaps.js'

/** 한 번에 모으는 권고 수 상한 — 기간이 길어도 응답이 끝없이 커지지 않게(최근 것부터) */
const MAX_SOURCES = 1000

export interface GapFilter {
  since: Date
  /** null이면 모든 부문(부문 없는 요청 포함) */
  divisions: string[] | null
  stage?: Stage
}

@Injectable()
export class GapStore {
  constructor(@Inject(Database) private readonly db: Database) {}

  /** 끝난 AI 권고(초안 점검 제외)의 관심사 지도. advice@1은 읽을 때 지도를 채운다 */
  async sources(filter: GapFilter): Promise<GapSource[]> {
    const rows = await this.db.client.aiRequest.findMany({
      where: {
        kind: 'advice',
        status: 'completed',
        finishedAt: { gte: filter.since },
        ...(filter.stage ? { stage: filter.stage } : {}),
        ...(filter.divisions ? { division: { code: { in: filter.divisions } } } : {}),
        advice: { isNot: null },
      },
      select: {
        id: true,
        requesterId: true,
        stage: true,
        finishedAt: true,
        division: { select: { code: true } },
        advice: { select: { body: true } },
      },
      orderBy: { finishedAt: 'desc' },
      take: MAX_SOURCES,
    })
    return rows.flatMap((r) => {
      if (!r.advice || !r.finishedAt || !isAdviceStage(r.stage)) return []
      const advice = normalizeAdvice(r.advice.body as unknown as StoredAdvice)
      return [
        {
          requestId: r.id,
          requesterId: r.requesterId,
          stage: r.stage,
          division: r.division?.code ?? null,
          finishedAt: r.finishedAt,
          advice,
        },
      ]
    })
  }
}
