import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import { type DivisionCode, seesReviewProgressOnly, type Subject } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { matchTerms, type TermHit, type TermNames } from '../../../shared/text/term-match.js'
import { projectRefOf } from '../../artifacts/index.js'
import { parseBody } from '../domain/rev-body.js'
import { FINDING_STORE, type FindingStore } from './finding.store.js'
import type { ProgressSource } from './review-progress.js'
import { GATE_REPOSITORY, type GateRepository } from './gate.repository.js'
import { ReviewQueries } from './review-queries.js'
import { ReviewViews } from './review-views.js'

const NOTE_MAX = 300

export interface ReviewHit {
  citation: string
  title: string
  system: { id: string; name: string }
  division: string
  gate: string
  result: string | null
  project: { id: string; code: string; division: string } | null
  progressOnly: boolean
}

export interface ReviewMatch extends ReviewHit {
  hits: TermHit[]
  /** 내용에서 맞은 곳(summary·C-n·F-n). 내용을 볼 수 없는 사람에게는 늘 비어 있다 */
  matchedIn: string[]
}

export interface ReviewDigest {
  citation: string
  title: string
  system: { id: string; name: string }
  division: string
  gate: string
  result: string | null
  level: 'full' | 'progress'
  checklist: { key: string; question: string; answer: string | null; note: string }[]
  findings: { key: string; title: string; severity: string; status: string }[]
}

type FindingText = { no: number; title: string; body: string }

/** 이름 하나가 나올 수 있는 리뷰로 좁히는 조건. 볼 수 있는 곳인지는 matchReview가 다시 가린다 */
const mentions = (name: string): Prisma.ArtifactWhereInput[] => {
  const contains = { contains: name, mode: 'insensitive' } as const
  return [
    { code: { startsWith: name.toUpperCase() } },
    { approvedTitle: contains },
    { approvedText: contains },
    { review: { system: { name: contains } } },
    { review: { findings: { some: { OR: [{ title: contains }, { body: contains }] } } } },
  ]
}

/** findings가 null이면 진행만 보는 사람이다 */
function matchReview(
  source: ProgressSource,
  terms: readonly TermNames[],
  findings: readonly FindingText[] | null,
): { match: ReviewMatch; updatedAt: Date } | null {
  const version = source.versions.find((v) => v.versionNo === source.approvedVersionNo)
  const { review } = source
  if (!version || !review) return null
  const body = findings ? parseBody(version.body) : null
  const found = matchTerms(terms, {
    code: source.code,
    title: version.title,
    names: [review.system.name],
    parts: body
      ? [
          { key: 'summary', text: body.summary },
          ...body.answers.map((a) => ({ key: `C-${a.itemNo}`, text: a.note })),
          ...(findings ?? []).map((f) => ({ key: `F-${f.no}`, text: `${f.title}\n${f.body}` })),
        ]
      : [],
  })
  if (!found) return null
  const project = projectRefOf(source.project)
  return {
    updatedAt: version.updatedAt,
    match: {
      citation: `${source.code}@v${version.versionNo}`,
      title: version.title,
      system: { id: review.system.id, name: review.system.name },
      division: source.divisions[0]?.division.code ?? '',
      gate: review.gate.name,
      result: review.result,
      project: project ? { id: project.id, code: project.code, division: project.division } : null,
      progressOnly: findings === null,
      ...found,
    },
  }
}

/**
 * 다른 영역(007 AI 권고)이 쓰는 리뷰 공개 서비스. 영업은 결과(통과·조건부)만 받고 체크리스트 응답·지적 내용은 받지 않는다(005 FR-031).
 * 승인된 리뷰만 다룬다.
 */
@Injectable()
export class ReviewDigests {
  constructor(
    @Inject(ReviewQueries) private readonly queries: ReviewQueries,
    @Inject(ReviewViews) private readonly views: ReviewViews,
    @Inject(GATE_REPOSITORY) private readonly gates: GateRepository,
    @Inject(FINDING_STORE) private readonly findings: FindingStore,
    @Inject(Database) private readonly db: Database,
  ) {}

  async search(
    actor: Subject,
    input: { q?: string; project?: string; systemId?: string; limit: number },
  ): Promise<ReviewHit[]> {
    const page = await this.queries.search(actor, {
      status: 'approved',
      ...(input.q ? { q: input.q } : {}),
      ...(input.project ? { project: input.project } : {}),
      ...(input.systemId ? { systemId: input.systemId } : {}),
      page: 1,
      limit: input.limit,
    })
    const approved = await this.approvedVersions(page.items.map((i) => i.code))
    return page.items.flatMap((i) => {
      const versionNo = approved.get(i.code)
      return versionNo
        ? [
            {
              citation: `${i.code}@v${versionNo}`,
              title: i.title,
              system: { id: i.system.id, name: i.system.name },
              division: i.system.division,
              gate: i.gate.name,
              result: i.result,
              project: i.project
                ? { id: i.project.id, code: i.project.code, division: i.project.division }
                : null,
              progressOnly: seesReviewProgressOnly(actor, [i.system.division as DivisionCode]),
            },
          ]
        : []
    })
  }

  /**
   * 여러 낱말로 승인된 리뷰를 찾는다(070). 요약·체크리스트 의견·지적사항은 본문을 볼 수 있는 사람에게만 대조하고,
   * 진행만 보는 사람은 코드·제목·시스템 이름으로 안 맞으면 결과에 나오지 않는다(내용에 맞았다는 사실도 알리지 않는다).
   */
  async searchTerms(
    actor: Subject,
    input: { terms: readonly TermNames[]; project?: string | undefined },
  ): Promise<ReviewMatch[]> {
    const [division, code] = input.project?.split('/') ?? []
    const sources = await this.views.sources({
      approvedVersionNo: { not: null },
      review: { discardedAt: null },
      OR: input.terms.flat().flatMap(mentions),
      ...(input.project ? { project: { code: code ?? '', division: { code: division ?? '' } } } : {}),
    })
    const seen = sources.flatMap((source) => {
      const access = this.views.access(actor, source)
      return access && source.versions.at(-1)?.status === 'approved' ? [{ source, access }] : []
    })
    const findings = await this.findingTexts(seen.filter((s) => s.access === 'full').map((s) => s.source.id))
    return seen
      .flatMap(
        ({ source, access }) =>
          matchReview(source, input.terms, access === 'full' ? (findings.get(source.id) ?? []) : null) ?? [],
      )
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .map((m) => m.match)
  }

  private async findingTexts(reviewIds: readonly string[]): Promise<Map<string, FindingText[]>> {
    const rows = await this.db.client.reviewFinding.findMany({
      where: { reviewId: { in: [...reviewIds] } },
      select: { reviewId: true, no: true, title: true, body: true },
      orderBy: { no: 'asc' },
    })
    const byReview = new Map<string, FindingText[]>()
    for (const row of rows) byReview.set(row.reviewId, [...(byReview.get(row.reviewId) ?? []), row])
    return byReview
  }

  /** 볼 수 없거나 그 버전이 현재 승인본이 아니면 null */
  async digest(actor: Subject, code: string, versionNo: number): Promise<ReviewDigest | null> {
    const [source] = await this.views.sources({ code })
    if (!source?.review) return null
    const access = this.views.access(actor, source)
    if (!access || source.approvedVersionNo !== versionNo) return null
    const version = source.versions.find((v) => v.versionNo === versionNo)
    if (!version) return null
    const base = {
      citation: `${code}@v${versionNo}`,
      title: version.title,
      system: source.review.system,
      division: source.divisions[0]?.division.code ?? '',
      gate: source.review.gate.name,
      result: source.review.result,
    }
    if (access === 'progress') return { ...base, level: 'progress', checklist: [], findings: [] }
    const body = parseBody(version.body)
    const checklist = await this.gates.checklist(body.templates.checklistVersionId)
    const questions = new Map((checklist?.items ?? []).map((i) => [i.no, i.question]))
    return {
      ...base,
      level: 'full',
      checklist: body.answers.map((a) => ({
        key: `C-${a.itemNo}`,
        question: questions.get(a.itemNo) ?? '',
        answer: a.answer,
        note: a.note.slice(0, NOTE_MAX),
      })),
      findings: (await this.findings.list(source.id)).map((f) => ({
        key: `F-${f.no}`,
        title: f.title,
        severity: f.severity,
        status: f.status,
      })),
    }
  }

  private async approvedVersions(codes: readonly string[]): Promise<Map<string, number>> {
    const rows = await this.db.client.artifact.findMany({
      where: { code: { in: [...codes] }, type: 'REV', approvedVersionNo: { not: null } },
      select: { code: true, approvedVersionNo: true },
    })
    return new Map(rows.flatMap((r) => (r.approvedVersionNo ? [[r.code, r.approvedVersionNo] as const] : [])))
  }
}
