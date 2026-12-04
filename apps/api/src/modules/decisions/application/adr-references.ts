import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError, invalidField } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { ArtifactKernel, ArtifactReader, formatCitation, parseCitation } from '../../artifacts/index.js'
import { BaselineConformance } from '../../baselines/index.js'
import { checkSupersedes, type SupersedeTarget } from '../domain/supersede.js'
import { ADR_REPOSITORY, type AdrRepository } from './adr.repository.js'
import type { AdrVersion } from './adr-loader.js'
import { orNullIfMissing } from '../../../shared/errors/missing.js'

const GROUNDS_MAX = 30
const GROUND = /^(\S+@v[1-9]\d*)(?: #([1-9]\d*))?$/
const REFERENCE_SELECT = { id: true, toVersionNo: true, to: { select: { code: true } } } as const

type Relation = 'grounds' | 'supersedes'
type VersionRef = { code: string; versionNo: number }

/**
 * ADR 버전의 근거·대체 참조. 커널 참조는 버전 단위로, 기준선 항목 번호는 모듈 행으로 둔다(research D6).
 */
@Injectable()
export class AdrReferences {
  constructor(
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(BaselineConformance) private readonly conformance: BaselineConformance,
    @Inject(ADR_REPOSITORY) private readonly adrs: AdrRepository,
    @Inject(Database) private readonly db: Database,
  ) {}

  /** 근거(FR-006): 원칙 버전 인용 또는 기준선 항목 인용. 새로 고르는 근거는 현재 승인된 활성 버전이어야 한다. */
  async syncGrounds(
    actor: Subject,
    target: VersionRef,
    version: AdrVersion,
    grounds: readonly string[],
  ): Promise<void> {
    const items = parseGrounds(grounds)
    const existing = new Set(await this.groundCitations(version.id))
    for (const [citation, nos] of items) {
      if (existing.has(citation) && nos.every((no) => existing.has(`${citation} #${no}`))) continue
      await this.checkNewGround(actor, citation, nos)
    }
    await this.kernel.setReferences(actor, target, 'grounds', [...items.keys()])
    const refOf = await this.referenceIds(version.id)
    await this.adrs.replaceGroundItems(
      version.id,
      [...items].flatMap(([citation, nos]) =>
        nos
          .map((itemNo) => ({ referenceId: refOf.get(citation) ?? '', itemNo }))
          .filter((r) => r.referenceId),
      ),
    )
  }

  /** 대체할 ADR(FR-015·FR-016): 승인본 버전으로 고정한 커널 supersedes 참조 */
  async syncSupersedes(
    actor: Subject,
    target: VersionRef,
    version: AdrVersion,
    codes: readonly string[],
  ): Promise<void> {
    const unique = [...new Set(codes.map((c) => c.trim()))]
    const existing = await this.db.client.artifactReference.findMany({
      where: { fromVersionId: version.id, relation: 'supersedes' },
      select: { toVersionNo: true, to: { select: { code: true } } },
    })
    const kept = new Map(existing.map((r) => [r.to.code, formatCitation(r.to.code, r.toVersionNo)]))
    const fresh = await Promise.all(
      unique.filter((c) => !kept.has(c)).map((c) => this.supersedeTarget(actor, c)),
    )
    const keptCodes = unique.filter((c) => kept.has(c))
    const chain = await this.supersedeChain()
    checkSupersedes(
      target.code,
      [...keptCodes.map((c) => ({ code: c, approved: true, superseded: false })), ...fresh],
      (c) => chain.get(c) ?? [],
    )
    await this.kernel.setReferences(actor, target, 'supersedes', [
      ...keptCodes.map((c) => kept.get(c) ?? ''),
      ...fresh.map((t) => t.citation),
    ])
  }

  /** 대체 사슬: ADR 코드 → 그 ADR(어느 버전이든)이 대체 대상으로 가리킨 ADR 코드들 */
  async supersedeChain(): Promise<Map<string, string[]>> {
    const rows = await this.db.client.artifactReference.findMany({
      where: { relation: 'supersedes', to: { type: 'ADR' } },
      select: { to: { select: { code: true } }, from: { select: { artifact: { select: { code: true } } } } },
    })
    const chain = new Map<string, string[]>()
    for (const r of rows)
      chain.set(r.from.artifact.code, [...(chain.get(r.from.artifact.code) ?? []), r.to.code])
    return chain
  }

  /** 개정 초안에 직전 승인본의 근거·대체 참조와 근거 항목 행을 옮긴다. 더는 참조할 수 없는 대상은 건너뛴다. */
  async copyToDraft(actor: Subject, code: string, fromVersionId: string, draft: AdrVersion): Promise<void> {
    for (const relation of ['grounds', 'supersedes'] as const)
      for (const citation of await this.citationsOf(fromVersionId, relation))
        await this.kernel
          .addReference(actor, { code, versionNo: draft.versionNo }, citation, relation)
          .catch((error: unknown) => {
            if (!(error instanceof DomainError) || error.code !== 'invalid-reference') throw error
          })
    await this.copyGroundItems(fromVersionId, draft.id)
  }

  /** 근거 인용 목록: 버전 인용 + 항목 인용(`… #n`) */
  async groundCitations(versionId: string): Promise<string[]> {
    const refs = await this.db.client.artifactReference.findMany({
      where: { fromVersionId: versionId, relation: 'grounds' },
      select: REFERENCE_SELECT,
    })
    const items = await this.adrs.groundItems([versionId])
    return refs.flatMap((r) => {
      const citation = formatCitation(r.to.code, r.toVersionNo)
      return [citation, ...items.filter((i) => i.referenceId === r.id).map((i) => `${citation} #${i.itemNo}`)]
    })
  }

  /** 아직 현재 승인 버전인 근거만(대체·폐기된 근거는 새 ADR에 옮기지 않음) */
  async currentGrounds(actor: Subject, citations: readonly string[]): Promise<string[]> {
    const result: string[] = []
    for (const ground of citations) {
      const base = ground.split(' #')[0] ?? ground
      const parsed = parseCitation(base)
      if (!parsed) continue
      const target = await orNullIfMissing(this.reader.visible(actor, parsed.code))
      if (
        target?.artifact.approved?.versionNo === parsed.versionNo &&
        target.artifact.snapshot.lifecycle === 'active'
      )
        result.push(ground)
    }
    return result
  }

  private async checkNewGround(actor: Subject, citation: string, nos: readonly number[]): Promise<void> {
    const parsed = parseCitation(citation)
    const target = parsed ? await orNullIfMissing(this.reader.visible(actor, parsed.code)) : null
    const pinned = target?.artifact.approved
    if (
      !parsed ||
      !target ||
      !pinned ||
      pinned.versionNo !== parsed.versionNo ||
      target.artifact.snapshot.lifecycle !== 'active'
    )
      throw invalidField('grounds', `${citation}은 현재 승인된 버전이 아닙니다`)
    for (const no of nos)
      if (!(await this.conformance.hasOwnItem(parsed.code, parsed.versionNo, no)))
        throw invalidField(
          'grounds',
          `${citation}에 #${no} 항목이 없습니다(상속 항목은 기반 기준선으로 인용)`,
        )
  }

  private async supersedeTarget(
    actor: Subject,
    code: string,
  ): Promise<SupersedeTarget & { citation: string }> {
    const loaded = await orNullIfMissing(this.reader.visible(actor, code))
    if (!loaded || loaded.artifact.snapshot.type !== 'ADR')
      throw invalidField('supersedes', `${code}를 찾을 수 없습니다`)
    const row = await this.adrs.adr(loaded.artifact.snapshot.id)
    const approved = loaded.artifact.approved
    return {
      code,
      approved: Boolean(approved) && loaded.artifact.snapshot.lifecycle === 'active',
      superseded: Boolean(row?.supersededByArtifactId),
      citation: approved ? formatCitation(code, approved.versionNo) : '',
    }
  }

  private async copyGroundItems(fromVersionId: string, draftId: string): Promise<void> {
    const fromItems = await this.adrs.groundItems([fromVersionId])
    if (fromItems.length === 0) return
    const fromRefs = await this.db.client.artifactReference.findMany({
      where: { id: { in: fromItems.map((i) => i.referenceId) } },
      select: REFERENCE_SELECT,
    })
    const citationOf = new Map(fromRefs.map((r) => [r.id, formatCitation(r.to.code, r.toVersionNo)]))
    const refOf = await this.referenceIds(draftId)
    await this.adrs.replaceGroundItems(
      draftId,
      fromItems.flatMap((i) => {
        const referenceId = refOf.get(citationOf.get(i.referenceId) ?? '')
        return referenceId ? [{ referenceId, itemNo: i.itemNo }] : []
      }),
    )
  }

  /** 버전의 근거 참조: 인용 → 참조 ID */
  private async referenceIds(versionId: string): Promise<Map<string, string>> {
    const refs = await this.db.client.artifactReference.findMany({
      where: { fromVersionId: versionId, relation: 'grounds' },
      select: REFERENCE_SELECT,
    })
    return new Map(refs.map((r) => [formatCitation(r.to.code, r.toVersionNo), r.id]))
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

/** 근거 입력을 버전 인용 → 항목 번호들로 묶는다. 원칙은 버전만, 기준선은 항목까지 인용한다. */
function parseGrounds(grounds: readonly string[]): Map<string, number[]> {
  const unique = [...new Set(grounds.map((g) => g.trim()))]
  if (unique.length > GROUNDS_MAX) throw invalidField('grounds', `근거는 ${GROUNDS_MAX}개까지입니다`)
  const items = new Map<string, number[]>()
  unique.forEach((ground, i) => {
    const match = GROUND.exec(ground)
    const parsed = match?.[1] ? parseCitation(match[1]) : null
    if (!match?.[1] || !parsed) throw invalidField(`grounds.${i}`, '근거 인용 형식이 올바르지 않습니다')
    const isPrinciple = parsed.code.startsWith('PRN-')
    const isBaseline = parsed.code.startsWith('BSL-')
    if ((isPrinciple && match[2]) || (isBaseline && !match[2]) || (!isPrinciple && !isBaseline))
      throw invalidField(`grounds.${i}`, '근거는 원칙 버전(PRN-…@vN) 또는 기준선 항목(BSL-…@vN #n)입니다')
    items.set(match[1], [...(items.get(match[1]) ?? []), ...(match[2] ? [Number(match[2])] : [])])
  })
  return items
}
