import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { ArtifactKernel, ArtifactReader, formatCitation, parseCitation } from '../../artifacts/index.js'
import { type EvidenceRef, evidenceLabel, ReviewEvidence } from '../../gate-reviews/index.js'
import type { CmpBody } from '../domain/cmp-body.js'
import { AssessmentRepository, type CitationRow } from '../infrastructure/prisma-assessment.repository.js'
import { orNullIfMissing } from '../../../shared/errors/missing.js'

interface Collected extends EvidenceRef {
  itemKey: string
  part: CitationRow['part']
}

/** 본문의 증빙 인용(자가 점검·판정 인용, ADR형 예외)을 모은다 */
export function collectCitations(body: CmpBody): Collected[] {
  const result: Collected[] = []
  for (const item of body.items) {
    for (const c of item.self.citations) result.push({ ...c, itemKey: item.key, part: 'self' })
    for (const c of item.judgment.citations) result.push({ ...c, itemKey: item.key, part: 'judgment' })
    if (item.exception?.kind === 'adr') {
      const parsed = parseCitation(item.exception.adr)
      if (parsed)
        result.push({
          code: parsed.code,
          versionNo: parsed.versionNo,
          target: 'version',
          itemKey: item.key,
          part: 'exception',
        })
    }
  }
  return result
}

/**
 * 증빙 인용 동기화(US3, FR-017·FR-018, research C7). 평가 버전 → 리뷰·ADR 버전을 커널 evidence 참조 하나로 두고,
 * 세부 인용(항목 C-n·지적사항 F-n, 어느 평가 항목·부분인지)은 compliance_citation에 둔다.
 * 새로 넣는 인용은 현재 승인된 활성 버전이어야 하고, 체크리스트 항목·지적사항은 실제로 있어야 한다.
 */
@Injectable()
export class EvidenceCitations {
  constructor(
    @Inject(ArtifactKernel) private readonly kernel: ArtifactKernel,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
    @Inject(ReviewEvidence) private readonly reviews: ReviewEvidence,
    @Inject(AssessmentRepository) private readonly store: AssessmentRepository,
    @Inject(Database) private readonly db: Database,
  ) {}

  async sync(
    actor: Subject,
    target: { code: string; versionNo: number; versionId: string },
    body: CmpBody,
    before: CmpBody | null,
  ): Promise<void> {
    const collected = collectCitations(body)
    const known = new Set(before ? collectCitations(before).map(evidenceLabel) : [])
    const fresh = collected.filter((c) => !known.has(evidenceLabel(c)))
    if (fresh.length > 0) await this.check(fresh)
    const versions = [...new Set(collected.map((c) => formatCitation(c.code, c.versionNo)))]
    await this.kernel.setReferences(
      actor,
      { code: target.code, versionNo: target.versionNo },
      'evidence',
      versions,
    )
    const refs = await this.db.client.artifactReference.findMany({
      where: { fromVersionId: target.versionId, relation: 'evidence' },
      select: { id: true, toVersionNo: true, to: { select: { code: true } } },
    })
    const refOf = new Map(refs.map((r) => [formatCitation(r.to.code, r.toVersionNo), r.id]))
    const rows = new Map<string, CitationRow>()
    for (const c of collected) {
      const referenceId = refOf.get(formatCitation(c.code, c.versionNo))
      if (!referenceId) continue
      const row: CitationRow = {
        referenceId,
        itemKey: c.itemKey,
        part: c.part,
        target: c.target,
        targetNo: c.no ?? null,
      }
      rows.set(`${referenceId}|${c.itemKey}|${c.part}|${c.target}|${c.no ?? 0}`, row)
    }
    await this.store.replaceCitations(target.versionId, [...rows.values()])
  }

  /** 새 인용 검사: 현재 승인 버전만, 리뷰 항목·지적사항은 실제로 있는 것만 */
  private async check(refs: readonly EvidenceRef[]): Promise<void> {
    const retired: string[] = []
    for (const ref of refs) {
      const target = await orNullIfMissing(this.reader.unchecked(ref.code))
      const approved = target?.artifact.approved
      if (!target || target.artifact.snapshot.lifecycle !== 'active' || approved?.versionNo !== ref.versionNo)
        retired.push(evidenceLabel(ref))
    }
    if (retired.length > 0)
      throw new DomainError('grounds-retired', `현재 승인 버전이 아닌 인용: ${retired.join(', ')}`, {
        data: { citations: retired },
      })
    const resolved = await this.reviews.resolve(refs.filter((r) => r.target !== 'version'))
    for (const ref of refs.filter((r) => r.target !== 'version')) {
      const view = resolved.get(evidenceLabel(ref))
      const missing = ref.target === 'checklist' ? view?.answer === undefined : view?.status === undefined
      if (!view || missing)
        throw new DomainError('validation', `${evidenceLabel(ref)}: 그 리뷰 버전에 없는 항목입니다`, {
          errors: [{ field: 'citations', message: `${evidenceLabel(ref)}: 그 리뷰 버전에 없는 항목입니다` }],
        })
    }
  }
}
