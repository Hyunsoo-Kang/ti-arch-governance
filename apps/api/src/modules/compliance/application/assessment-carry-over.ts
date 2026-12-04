import { Inject, Injectable } from '@nestjs/common'
import { isoDay, kstToday } from '../../../shared/time/date.js'
import { ArtifactReader, formatCitation } from '../../artifacts/index.js'
import type { CitationRef, CmpBody, ItemRow } from '../domain/cmp-body.js'
import { exceptionGroundKey, isExpired } from '../domain/exception.js'
import { AssessmentRepository, type SystemRow } from '../infrastructure/prisma-assessment.repository.js'
import { orNullIfMissing } from '../../../shared/errors/missing.js'

type PreviousException = Awaited<ReturnType<AssessmentRepository['exceptionsOf']>>[number]
type CarriedException = { exception: ItemRow['exception']; expired: boolean }

/** 직전 평가에서 이어받는 예외(FR-026, research C13)와 재평가 때의 증빙 인용 정리 */
@Injectable()
export class AssessmentCarryOver {
  constructor(
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(AssessmentRepository) private readonly store: AssessmentRepository,
  ) {}

  /**
   * 같은 시스템 직전 승인 평가의 같은 근거 키 예외. 유효한 예외는 판정 초기값(예외 승인)으로 채우고,
   * 만료된 예외는 안내(prefill.expired)만 붙인다.
   */
  async prefill(body: CmpBody, system: SystemRow, exceptArtifactId?: string): Promise<CmpBody> {
    const previous = await this.store.previousApproved(
      await this.store.systemFamily(system.id),
      exceptArtifactId,
    )
    if (!previous) return body
    const exceptions = await this.store.exceptionsOf(previous.versionId)
    if (exceptions.length === 0) return body
    const today = kstToday()
    const from = formatCitation(previous.code, previous.versionNo)
    const byGround = new Map(exceptions.map((e) => [e.groundKey, e]))
    const baselineOf = new Map(body.baselineItems.map((b) => [`B-${b.no}`, b]))
    const items: ItemRow[] = []
    for (const item of body.items) {
      const found = byGround.get(exceptionGroundKey(item.key, baselineOf.get(item.key)))
      items.push(found ? this.prefilled(item, from, await this.carried(found, today)) : item)
    }
    return { ...body, items }
  }

  /** 재평가 복사 때 현재 승인 버전이 아닌 증빙 인용은 버린다 */
  async currentCitationsOnly(body: CmpBody): Promise<CmpBody> {
    const items: ItemRow[] = []
    for (const item of body.items) {
      let exception = item.exception
      if (exception?.kind === 'adr') {
        const [code, v] = exception.adr.split('@v')
        if (!code || !v || !(await this.isCurrent(code, Number(v)))) exception = null
      }
      items.push({
        ...item,
        self: { ...item.self, citations: await this.currentOnly(item.self.citations) },
        judgment: { ...item.judgment, citations: await this.currentOnly(item.judgment.citations) },
        exception,
      })
    }
    return { ...body, items }
  }

  private prefilled(item: ItemRow, from: string, { exception, expired }: CarriedException): ItemRow {
    const prefilled: ItemRow = { ...item, prefill: { from, expired } }
    if (exception && item.judgment.value === null) {
      prefilled.judgment = { value: 'exception', note: `${from}에서 승인한 예외를 이어 씀`, citations: [] }
      prefilled.exception = exception
    }
    return prefilled
  }

  private async carried(found: PreviousException, today: string): Promise<CarriedException> {
    const expiresOn = isoDay(found.expiresOn)
    if (isExpired(expiresOn, today)) return { exception: null, expired: true }
    if (found.kind === 'adr' && found.adrArtifactId && found.adrVersionNo) {
      const code = await this.reader.codeOf(found.adrArtifactId)
      if (code && (await this.isCurrent(code, found.adrVersionNo)))
        return { exception: { kind: 'adr', adr: formatCitation(code, found.adrVersionNo) }, expired: false }
      return { exception: null, expired: true }
    }
    if (found.kind === 'own' && found.reason && expiresOn)
      return { exception: { kind: 'own', reason: found.reason, expiresOn }, expired: false }
    return { exception: null, expired: false }
  }

  private async isCurrent(code: string, versionNo: number): Promise<boolean> {
    const target = await orNullIfMissing(this.reader.unchecked(code))
    return (
      target?.artifact.snapshot.lifecycle === 'active' && target.artifact.approved?.versionNo === versionNo
    )
  }

  private async currentOnly(refs: readonly CitationRef[]): Promise<CitationRef[]> {
    const result: CitationRef[] = []
    for (const r of refs) if (await this.isCurrent(r.code, r.versionNo)) result.push(r)
    return result
  }
}
