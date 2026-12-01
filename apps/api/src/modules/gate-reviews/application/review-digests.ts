import { Inject, Injectable } from '@nestjs/common'
import { type DivisionCode, seesReviewProgressOnly, type Subject } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { parseBody } from '../domain/rev-body.js'
import { FINDING_STORE, type FindingStore } from './finding.store.js'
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
