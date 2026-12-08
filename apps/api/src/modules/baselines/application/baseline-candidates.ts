import { canBeBase } from '../../../shared/scope/document-scope.js'
import { Inject, Injectable } from '@nestjs/common'
import type { ArchitectArea, Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { ArtifactReader, formatCitation } from '../../artifacts/index.js'
import { type BaselineScope, parseBody } from '../domain/baseline-body.js'
import { principleScopeOf } from '../../principles/index.js'
import { principleCovers } from './principle-coverage.js'

const CANDIDATES = 20
const APPROVED_SEARCH_MAX = 200

export interface ReferenceCandidate {
  code: string
  versionNo: number
  name: string
  citation: string
  scope: BaselineScope
}

/** 기준선 초안 편집 화면의 근거 원칙·기반 기준선 후보 */
@Injectable()
export class BaselineCandidates {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(Database) private readonly db: Database,
  ) {}

  /** 근거 원칙 후보: 볼 수 있는 승인 원칙 중 범위가 기준선 범위를 덮는 것(FR-008). */
  async grounds(actor: Subject, code: string, versionNo: number, q: string | undefined) {
    const scope = (await this.versionBody(actor, code, versionNo)).scope
    const approved = await this.approvedOf(actor, 'PRN', q)
    return approved
      .flatMap(({ artifact, approved: version }) => {
        const principleScope = principleScopeOf(version.body)
        return principleScope && principleCovers(version.body, scope)
          ? [this.candidate(artifact.snapshot.code, version.versionNo, version.title, principleScope)]
          : []
      })
      .slice(0, CANDIDATES)
  }

  /** 기반 기준선 후보: 같은 영역 승인 기준선 중 기반이 될 수 있는 범위(FR-010a, 053). */
  async bases(actor: Subject, code: string, versionNo: number): Promise<ReferenceCandidate[]> {
    const { artifact } = await this.reader.visible(actor, code)
    const own = (await this.versionBody(actor, code, versionNo)).scope
    const approved = await this.approvedOf(actor, 'BSL', undefined, artifact.snapshot.architectArea)
    return approved.flatMap(({ artifact: target, approved: version }) => {
      if (target.snapshot.code === code) return []
      const body = parseBody(version.body)
      return canBeBase(body.scope, own)
        ? [this.candidate(target.snapshot.code, version.versionNo, version.title, body.scope)]
        : []
    })
  }

  private candidate(code: string, versionNo: number, name: string, scope: BaselineScope): ReferenceCandidate {
    return { code, versionNo, name, citation: formatCitation(code, versionNo), scope }
  }

  private async versionBody(actor: Subject, code: string, versionNo: number) {
    const { artifact, versions } = await this.reader.visible(actor, code)
    const version = versions.find((v) => v.versionNo === versionNo)
    if (artifact.snapshot.type !== 'BSL' || !version) throw new DomainError('not-found', '기준선 없음')
    return parseBody(version.body)
  }

  private async approvedOf(
    actor: Subject,
    type: 'PRN' | 'BSL',
    q: string | undefined,
    area?: ArchitectArea | null,
  ) {
    const term = q?.trim()
    const rows = await this.db.client.artifact.findMany({
      where: {
        type,
        lifecycle: 'active',
        approvedVersionNo: { not: null },
        ...(area ? { architectArea: area } : {}),
        ...(term
          ? {
              OR: [
                { code: { contains: term, mode: 'insensitive' } },
                { approvedTitle: { contains: term, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      select: { code: true },
      orderBy: { code: 'asc' },
      take: APPROVED_SEARCH_MAX,
    })
    return this.reader.approvedVisible(
      actor,
      rows.map((r) => r.code),
    )
  }
}
