import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { ArtifactKernel, ArtifactReader, formatCitation, parseCitation } from '../../artifacts/index.js'
import {
  type BaselineScope,
  coversScope,
  parseBody,
  scopeDivisions,
  scopeSchema,
} from '../domain/baseline-body.js'
import { orNullIfMissing } from '../../../shared/errors/missing.js'

const GROUNDS_MAX = 20

type Relation = 'grounds' | 'extends'
type VersionRef = { code: string; versionNo: number }
type Loaded = Awaited<ReturnType<ArtifactReader['visible']>>

/** 기준선 버전의 근거 원칙(grounds)·기반 기준선(extends) 참조 */
@Injectable()
export class BaselineReferences {
  constructor(
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(Database) private readonly db: Database,
  ) {}

  /** 근거는 원칙 인용(PRN-…@vN)이고, 새로 고르는 근거는 현재 승인 버전이면서 기준선 범위를 덮어야 한다. */
  async syncGrounds(
    actor: Subject,
    target: VersionRef,
    versionId: string,
    baselineScope: BaselineScope,
    citations: readonly string[],
  ): Promise<void> {
    const unique = [...new Set(citations)]
    if (unique.length > GROUNDS_MAX) throw invalidField('grounds', `근거 원칙은 ${GROUNDS_MAX}개까지입니다`)
    const existing = new Set(await this.citationsOf(versionId, 'grounds'))
    const scope = scopeDivisions(baselineScope)
    for (const citation of unique) {
      const parsed = parseCitation(citation)
      if (!parsed || !parsed.code.startsWith('PRN-'))
        throw invalidField('grounds', '근거는 원칙 인용(PRN-…@vN)이어야 합니다')
      if (existing.has(citation)) continue
      const principle = await this.currentApproved(actor, parsed.code, parsed.versionNo)
      if (!principle) throw invalidField('grounds', `${citation}은 현재 승인된 원칙 버전이 아닙니다`)
      if (
        !coversScope(scopeDivisions(scopeSchema.parse((principle.body as { scope: unknown }).scope)), scope)
      )
        throw new DomainError('grounds-scope', `${citation}의 적용 범위가 기준선 범위를 덮지 않습니다`)
    }
    await this.kernel.setReferences(actor, target, 'grounds', unique)
  }

  /** 기반은 사업부문 기준선만 가지며, 같은 영역 전사 공통 기준선의 현재 승인 버전이어야 한다. */
  async syncBase(
    actor: Subject,
    owner: Loaded['artifact'],
    target: VersionRef,
    versionId: string,
    scope: BaselineScope,
    citation: string | null,
  ): Promise<void> {
    const existing = await this.citationsOf(versionId, 'extends')
    if (citation === null || scope.kind === 'common') {
      if (citation !== null) throw invalidField('base', '전사 공통 기준선은 기반을 가질 수 없습니다')
      if (existing.length > 0) await this.kernel.setReferences(actor, target, 'extends', [])
      return
    }
    if (existing.includes(citation)) return
    if (!(await this.isValidBase(actor, owner, target.code, citation)))
      throw invalidField('base', '기반은 같은 영역 전사 공통 기준선의 현재 승인 버전이어야 합니다')
    await this.kernel.setReferences(actor, target, 'extends', [citation])
  }

  /** 개정 초안에 직전 승인본의 근거·기반을 옮긴다. 폐기·대체된 대상은 옮기지 않는다(사전 검사가 다시 묻는다). */
  async copyToDraft(actor: Subject, target: VersionRef, fromVersionId: string): Promise<void> {
    for (const relation of ['grounds', 'extends'] as const)
      for (const citation of await this.citationsOf(fromVersionId, relation))
        await this.kernel.addReference(actor, target, citation, relation).catch((error: unknown) => {
          if (!(error instanceof DomainError) || error.code !== 'invalid-reference') throw error
        })
  }

  private async isValidBase(
    actor: Subject,
    owner: Loaded['artifact'],
    code: string,
    citation: string,
  ): Promise<boolean> {
    const parsed = parseCitation(citation)
    if (!parsed?.code.startsWith('BSL-') || parsed.code === code) return false
    const target = await orNullIfMissing(this.reader.visible(actor, parsed.code))
    const approved = target?.artifact.approved
    return Boolean(
      target &&
      approved &&
      approved.versionNo === parsed.versionNo &&
      target.artifact.snapshot.lifecycle === 'active' &&
      target.artifact.snapshot.architectArea === owner.snapshot.architectArea &&
      parseBody(approved.body).scope.kind === 'common',
    )
  }

  private async currentApproved(actor: Subject, code: string, versionNo: number) {
    const target = await orNullIfMissing(this.reader.visible(actor, code))
    const pinned = target?.artifact.approved
    if (
      !target ||
      !pinned ||
      pinned.versionNo !== versionNo ||
      target.artifact.snapshot.lifecycle !== 'active'
    )
      return null
    return pinned
  }

  private async citationsOf(versionId: string, relation: Relation): Promise<string[]> {
    const rows = await this.db.client.artifactReference.findMany({
      where: { fromVersionId: versionId, relation },
      select: { toVersionNo: true, to: { select: { code: true } } },
      orderBy: { createdAt: 'asc' },
    })
    return rows.map((r) => formatCitation(r.to.code, r.toVersionNo))
  }
}
