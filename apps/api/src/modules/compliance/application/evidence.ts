import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { isoDay, kstToday } from '../../../shared/time/date.js'
import { ArtifactReader, formatCitation } from '../../artifacts/index.js'
import { AdrExceptions } from '../../decisions/index.js'
import { ReviewEvidence } from '../../gate-reviews/index.js'
import { isBaselineKey, keyNo } from '../domain/cmp-body.js'
import { exceptionGroundKey, isExpired } from '../domain/exception.js'
import { groundKeyOf } from '../domain/templates.js'
import { AssessmentRepository } from '../infrastructure/prisma-assessment.repository.js'
import { AssessmentReadiness } from './assessment-readiness.js'
import { AssessmentWriter } from './assessment-writer.js'
import { parseGroundCitation } from './grounds.js'

const groundKeyOfCitation = (citation: string): string | null => {
  const g = parseGroundCitation(citation)
  return g ? groundKeyOf(g) : null
}

/**
 * 참고 증빙 후보(US3, FR-016·FR-017·FR-026, research C8). 평가 항목의 근거 키(원칙 코드, 기준선 코드#항목)와 같은 근거를 가진
 * 리뷰 체크리스트 응답·지적사항, 그 어긋남을 예외로 채택한 ADR, 직전 승인 평가의 예외를 모은다. 볼 수 있는 것만 낸다.
 */
@Injectable()
export class EvidenceCandidates {
  constructor(
    @Inject(AssessmentWriter) private readonly writer: AssessmentWriter,
    @Inject(AssessmentReadiness) private readonly readiness: AssessmentReadiness,
    @Inject(AssessmentRepository) private readonly store: AssessmentRepository,
    @Inject(ReviewEvidence) private readonly reviews: ReviewEvidence,
    @Inject(AdrExceptions) private readonly adrs: AdrExceptions,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
  ) {}

  async candidates(actor: Subject, code: string, versionNo: number, onlyKey?: string) {
    const { artifact, version } = await this.writer.load(actor, code, versionNo)
    const { body, templateVersion, row } = await this.readiness.context(artifact.snapshot.id, version)
    const byNo = new Map(templateVersion.items.map((i) => [i.no, i]))
    const baselineOf = new Map(body.baselineItems.map((b) => [`B-${b.no}`, b]))
    const reviews = await this.reviews.forSystem(row.systemId, actor)
    const adrList = await this.adrs.forSystem(row.systemId)
    const visibleAdrs = new Set(
      (await this.reader.approvedVisible(actor, [...new Set(adrList.map((a) => a.code))])).map(
        (a) => a.artifact.snapshot.code,
      ),
    )
    const previous = await this.store.previousApproved(
      await this.store.systemFamily(row.systemId),
      artifact.snapshot.id,
    )
    const previousExceptions = previous ? await this.store.exceptionsOf(previous.versionId) : []
    const adrCode = new Map<string, string | null>()
    for (const e of previousExceptions)
      if (e.adrArtifactId && !adrCode.has(e.adrArtifactId))
        adrCode.set(e.adrArtifactId, await this.reader.codeOf(e.adrArtifactId))
    const today = kstToday()

    return body.items
      .filter((item) => !onlyKey || item.key === onlyKey)
      .map((item) => {
        const baseline = baselineOf.get(item.key)
        const grounds = isBaselineKey(item.key)
          ? [baseline ? parseGroundCitation(baseline.citation) : null].filter((g) => g !== null)
          : (byNo.get(keyNo(item.key))?.grounds ?? [])
        const keys = new Set(grounds.map(groundKeyOf))
        const versionOf = new Map(grounds.map((g) => [groundKeyOf(g), g.versionNo]))
        const checklist = reviews.flatMap((r) =>
          r.checklist
            .filter((c) => c.grounds.some((g) => keys.has(groundKeyOf(g))))
            .map((c) => ({
              citation: c.citation,
              code: r.code,
              versionNo: r.versionNo,
              no: c.itemNo,
              gate: r.gate,
              question: c.question,
              answer: c.answer,
              note: c.note,
              otherVersion: c.grounds.some(
                (g) => keys.has(groundKeyOf(g)) && versionOf.get(groundKeyOf(g)) !== g.versionNo,
              ),
            })),
        )
        const findings = reviews.flatMap((r) =>
          r.findings
            .filter((f) => f.grounds.some((g) => keys.has(groundKeyOf(g))))
            .map((f) => ({
              citation: f.citation,
              code: r.code,
              versionNo: r.versionNo,
              no: f.no,
              title: f.title,
              severity: f.severity,
              status: f.status,
            })),
        )
        const adrs = adrList
          .filter((a) => visibleAdrs.has(a.code) && a.exception)
          .filter((a) =>
            (a.exception?.conflicts ?? []).some((c) =>
              baseline
                ? c.technologyId === baseline.technologyId && c.citation === baseline.citation
                : keys.has(groundKeyOfCitation(c.citation) ?? ''),
            ),
          )
          .map((a) => ({
            citation: a.citation,
            code: a.code,
            versionNo: a.versionNo,
            title: a.title,
            exceptionReason: a.exception?.reason ?? null,
          }))
        const groundKey = exceptionGroundKey(item.key, baseline)
        const prev = previousExceptions.find((e) => e.groundKey === groundKey)
        const expiresOn = isoDay(prev?.expiresOn)
        const prevAdr = prev?.adrArtifactId ? adrCode.get(prev.adrArtifactId) : null
        return {
          key: item.key,
          checklist,
          findings,
          adrs,
          previousException:
            prev && previous
              ? {
                  from: formatCitation(previous.code, previous.versionNo),
                  kind: prev.kind,
                  adr: prevAdr && prev.adrVersionNo ? formatCitation(prevAdr, prev.adrVersionNo) : null,
                  expiresOn,
                  expired: isExpired(expiresOn, today),
                }
              : null,
        }
      })
  }
}
