import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { AssessmentQueries } from './assessment-queries.js'
import { AssessmentViews } from './assessment-views.js'
import { orNullIfMissing } from '../../../shared/errors/missing.js'

const NOTE_MAX = 300

export interface AssessmentHit {
  citation: string
  title: string
  system: string
  division: string
  grade: string | null
  rate: number | null
  /** 영업처럼 결과만 보는 사람이면 true */
  progressOnly: boolean
}

export interface AssessmentDigest {
  citation: string
  title: string
  system: string
  division: string
  level: 'full' | 'progress'
  grade: string | null
  rate: number | null
  items: { key: string; question: string; judgment: string | null; note: string; exception: boolean }[]
}

/**
 * 다른 영역(007 AI 권고)이 쓰는 컴플라이언스 공개 서비스. 영업은 결과(등급·준수율)만 받고 판정 의견은 받지 않는다(006 FR-041).
 * 승인(또는 예외 승인)된 평가만 다룬다.
 */
@Injectable()
export class AssessmentDigests {
  constructor(
    @Inject(AssessmentQueries) private readonly queries: AssessmentQueries,
    @Inject(AssessmentViews) private readonly views: AssessmentViews,
    @Inject(Database) private readonly db: Database,
  ) {}

  async search(actor: Subject, input: { q?: string; limit: number }): Promise<AssessmentHit[]> {
    const page = await this.queries.search(actor, {
      ...(input.q ? { q: input.q } : {}),
      page: 1,
      limit: input.limit * 2,
    })
    const approved = await this.approvedVersions(page.items.map((i) => i.code))
    return page.items
      .flatMap((i) => {
        const versionNo = approved.get(i.code)
        return versionNo
          ? [
              {
                citation: `${i.code}@v${versionNo}`,
                title: i.title,
                system: i.system.name,
                division: i.system.division,
                grade: i.grade,
                rate: i.rate,
                progressOnly: !i.full,
              },
            ]
          : []
      })
      .slice(0, input.limit)
  }

  /** 볼 수 없거나 승인본이 아니면 null */
  async digest(actor: Subject, code: string, versionNo: number): Promise<AssessmentDigest | null> {
    const approved = (await this.approvedVersions([code])).get(code)
    if (approved !== versionNo) return null
    const detail = await orNullIfMissing(this.views.detail(actor, code))
    if (!detail) return null
    const base = {
      citation: `${code}@v${versionNo}`,
      title: detail.title,
      system: detail.system.name,
      division: detail.system.division,
      grade: detail.grade,
      rate: detail.rate,
    }
    if (detail.kind === 'progress') return { ...base, level: 'progress', items: [] }
    const version = await this.views.versionView(actor, code, versionNo)
    return {
      ...base,
      level: 'full',
      items: version.items.map((item) => ({
        key: item.key,
        question: item.question,
        judgment: item.judgment.value,
        note: item.judgment.note.slice(0, NOTE_MAX),
        exception: item.exception !== null,
      })),
    }
  }

  private async approvedVersions(codes: readonly string[]): Promise<Map<string, number>> {
    const rows = await this.db.client.artifact.findMany({
      where: { code: { in: [...codes] }, type: 'CMP', approvedVersionNo: { not: null }, lifecycle: 'active' },
      select: { code: true, approvedVersionNo: true },
    })
    return new Map(rows.flatMap((r) => (r.approvedVersionNo ? [[r.code, r.approvedVersionNo] as const] : [])))
  }
}
