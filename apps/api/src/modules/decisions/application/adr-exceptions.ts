import { Inject, Injectable } from '@nestjs/common'
import { Database } from '../../../shared/prisma/transaction.js'
import { formatCitation } from '../../artifacts/index.js'
import { parseBody } from '../domain/adr-body.js'

export interface AdrConflictView {
  technologyId: string
  citation: string
  level: 'prohibited' | 'sunset'
  versionLabel: string
  division: string
}

export interface AdrExceptionView {
  /** `ADR-0004@v1` */
  citation: string
  code: string
  versionNo: number
  title: string
  technologyIds: string[]
  exception: { reason: string; conflicts: AdrConflictView[] } | null
}

/**
 * 다른 영역(컴플라이언스)이 쓰는 ADR 공개 서비스(006 research C8·C9). ADR 본문 해석은 이 모듈만 한다.
 * 시스템을 대상으로 한 현재 승인 ADR 버전마다 관련 기술과 기준선 예외(사유·어긋남)를 돌려준다.
 */
@Injectable()
export class AdrExceptions {
  constructor(@Inject(Database) private readonly db: Database) {}

  async forSystem(systemId: string): Promise<AdrExceptionView[]> {
    const merged = await this.db.client.system.findMany({
      where: { mergedIntoId: systemId },
      select: { id: true },
    })
    const rows = await this.db.client.adrSystem.findMany({
      where: {
        systemId: { in: [systemId, ...merged.map((m) => m.id)] },
        version: { status: { in: ['approved', 'waived'] }, artifact: { lifecycle: 'active' } },
      },
      select: {
        version: {
          select: {
            id: true,
            versionNo: true,
            title: true,
            body: true,
            artifact: { select: { code: true } },
            adrTechnologies: { select: { technologyId: true } },
          },
        },
      },
    })
    const seen = new Set<string>()
    const result: AdrExceptionView[] = []
    for (const { version } of rows) {
      if (seen.has(version.id)) continue
      seen.add(version.id)
      let exception: AdrExceptionView['exception']
      try {
        const body = parseBody(version.body)
        exception = body.exception
          ? { reason: body.exception.reason, conflicts: body.exception.conflicts.map((c) => ({ ...c })) }
          : null
      } catch {
        exception = null
      }
      result.push({
        citation: formatCitation(version.artifact.code, version.versionNo),
        code: version.artifact.code,
        versionNo: version.versionNo,
        title: version.title,
        technologyIds: version.adrTechnologies.map((t) => t.technologyId),
        exception,
      })
    }
    return result.sort((a, b) => a.code.localeCompare(b.code))
  }
}
