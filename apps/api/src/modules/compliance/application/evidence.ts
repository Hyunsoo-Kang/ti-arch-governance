import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { isoDay, kstToday } from '../../../shared/time/date.js'
import { ArtifactReader, formatCitation } from '../../artifacts/index.js'
import { AdrExceptions } from '../../decisions/index.js'
import { ReviewEvidence } from '../../gate-reviews/index.js'
import { type BaselineItem, type ItemRow } from '../domain/cmp-body.js'
import { exceptionGroundKey, isExpired } from '../domain/exception.js'
import { groundKeyOf, type TemplateItem } from '../domain/templates.js'
import { AssessmentRepository } from '../infrastructure/prisma-assessment.repository.js'
import { AssessmentReadiness } from './assessment-readiness.js'
import { AssessmentLoader } from './assessment-loader.js'
import { itemGroundsOf } from '../domain/item-grounds.js'
import { parseGroundCitation } from '../domain/templates.js'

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
    @Inject(AssessmentLoader) private readonly loader: AssessmentLoader,
    @Inject(AssessmentReadiness) private readonly readiness: AssessmentReadiness,
    @Inject(AssessmentRepository) private readonly store: AssessmentRepository,
    @Inject(ReviewEvidence) private readonly reviews: ReviewEvidence,
    @Inject(AdrExceptions) private readonly adrs: AdrExceptions,
    @Inject(ArtifactReader) private readonly reader: ArtifactReader,
  ) {}

  async candidates(actor: Subject, code: string, versionNo: number, onlyKey?: string) {
    const { artifact, version } = await this.loader.load(actor, code, versionNo)
    const { body, templateVersion, row } = await this.readiness.context(artifact.snapshot.id, version)
    const ctx: CandidateContext = {
      byNo: new Map(templateVersion.items.map((i) => [i.no, i])),
      baselineOf: new Map(body.baselineItems.map((b) => [`B-${b.no}`, b])),
      reviews: await this.reviews.forSystem(row.systemId, actor),
      adrs: await this.visibleAdrs(actor, row.systemId),
      previous: await this.previousExceptions(row.systemId, artifact.snapshot.id),
      today: kstToday(),
    }
    return body.items
      .filter((item) => !onlyKey || item.key === onlyKey)
      .map((item) => candidatesOf(item, ctx))
  }

  private async visibleAdrs(actor: Subject, systemId: string): Promise<AdrRow[]> {
    const adrList = await this.adrs.forSystem(systemId)
    const visible = new Set(
      (await this.reader.approvedVisible(actor, [...new Set(adrList.map((a) => a.code))])).map(
        (a) => a.artifact.snapshot.code,
      ),
    )
    return adrList.filter((a) => visible.has(a.code) && a.exception)
  }

  private async previousExceptions(systemId: string, artifactId: string): Promise<PreviousExceptions | null> {
    const previous = await this.store.previousApproved(await this.store.systemFamily(systemId), artifactId)
    if (!previous) return null
    const rows = await this.store.exceptionsOf(previous.versionId)
    const adrCode = new Map<string, string | null>()
    for (const e of rows)
      if (e.adrArtifactId && !adrCode.has(e.adrArtifactId))
        adrCode.set(e.adrArtifactId, await this.reader.codeOf(e.adrArtifactId))
    return { from: formatCitation(previous.code, previous.versionNo), rows, adrCode }
  }
}

type ReviewRow = Awaited<ReturnType<ReviewEvidence['forSystem']>>[number]
type AdrRow = Awaited<ReturnType<AdrExceptions['forSystem']>>[number]
type ExceptionRow = Awaited<ReturnType<AssessmentRepository['exceptionsOf']>>[number]

interface PreviousExceptions {
  from: string
  rows: ExceptionRow[]
  adrCode: ReadonlyMap<string, string | null>
}

interface CandidateContext {
  byNo: ReadonlyMap<number, TemplateItem>
  baselineOf: ReadonlyMap<string, BaselineItem>
  reviews: readonly ReviewRow[]
  adrs: readonly AdrRow[]
  previous: PreviousExceptions | null
  today: string
}

interface GroundMatch {
  keys: ReadonlySet<string>
  versionOf: ReadonlyMap<string, number>
}

function candidatesOf(item: ItemRow, ctx: CandidateContext) {
  const baseline = ctx.baselineOf.get(item.key)
  const grounds = itemGroundsOf(item.key, ctx.baselineOf, ctx.byNo)
  const match: GroundMatch = {
    keys: new Set(grounds.map(groundKeyOf)),
    versionOf: new Map(grounds.map((g) => [groundKeyOf(g), g.versionNo])),
  }
  return {
    key: item.key,
    checklist: ctx.reviews.flatMap((r) => checklistOf(r, match)),
    findings: ctx.reviews.flatMap((r) => findingsOf(r, match)),
    adrs: ctx.adrs.filter((a) => adrMatches(a, baseline, match)).map(adrView),
    previousException: ctx.previous
      ? previousExceptionOf(ctx.previous, exceptionGroundKey(item.key, baseline), ctx.today)
      : null,
  }
}

function checklistOf(r: ReviewRow, { keys, versionOf }: GroundMatch) {
  return r.checklist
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
    }))
}

function findingsOf(r: ReviewRow, { keys }: GroundMatch) {
  return r.findings
    .filter((f) => f.grounds.some((g) => keys.has(groundKeyOf(g))))
    .map((f) => ({
      citation: f.citation,
      code: r.code,
      versionNo: r.versionNo,
      no: f.no,
      title: f.title,
      severity: f.severity,
      status: f.status,
    }))
}

function adrMatches(a: AdrRow, baseline: BaselineItem | undefined, { keys }: GroundMatch): boolean {
  return (a.exception?.conflicts ?? []).some((c) =>
    baseline
      ? c.technologyId === baseline.technologyId && c.citation === baseline.citation
      : keys.has(groundKeyOfCitation(c.citation) ?? ''),
  )
}

function adrView(a: AdrRow) {
  return {
    citation: a.citation,
    code: a.code,
    versionNo: a.versionNo,
    title: a.title,
    exceptionReason: a.exception?.reason ?? null,
  }
}

function previousExceptionOf(previous: PreviousExceptions, groundKey: string, today: string) {
  const prev = previous.rows.find((e) => e.groundKey === groundKey)
  if (!prev) return null
  const expiresOn = isoDay(prev.expiresOn)
  const adr = prev.adrArtifactId ? previous.adrCode.get(prev.adrArtifactId) : null
  return {
    from: previous.from,
    kind: prev.kind,
    adr: adr && prev.adrVersionNo ? formatCitation(adr, prev.adrVersionNo) : null,
    expiresOn,
    expired: isExpired(expiresOn, today),
  }
}
