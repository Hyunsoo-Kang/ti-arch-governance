import { Inject, Injectable } from '@nestjs/common'
import type { Prisma } from '../../../generated/prisma/client.js'
import type { Subject } from '../../../shared/authz/index.js'
import { Database } from '../../../shared/prisma/transaction.js'
import { matchTerms, type TermHit, type TermNames } from '../../../shared/text/term-match.js'
import { type CmpBody, parseBody } from '../domain/cmp-body.js'
import type { AssessmentSource } from './assessment-source.js'
import { AssessmentQueries } from './assessment-queries.js'
import { AssessmentViews } from './assessment-views.js'
import { orNullIfMissing } from '../../../shared/errors/missing.js'

const NOTE_MAX = 300

export interface AssessmentHit {
  citation: string
  title: string
  system: string
  division: string
  grade: string | null
  rate: number | null
  /** 영업처럼 결과만 보는 사람이면 true */
  progressOnly: boolean
}

export interface AssessmentMatch extends AssessmentHit {
  hits: TermHit[]
  /** 판정 의견이 맞은 항목(K-n·B-n). 의견을 볼 수 없는 사람에게는 늘 비어 있다 */
  matchedIn: string[]
}

export interface AssessmentDigest {
  citation: string
  title: string
  system: string
  division: string
  level: 'full' | 'progress'
  grade: string | null
  rate: number | null
  items: { key: string; question: string; judgment: string | null; note: string; exception: boolean }[]
}

/** 이름 하나가 나올 수 있는 평가로 좁히는 조건. 판정 의견인지, 볼 수 있는지는 matchAssessment가 다시 가린다 */
const mentions = (name: string): Prisma.ArtifactWhereInput[] => {
  const contains = { contains: name, mode: 'insensitive' } as const
  return [
    { code: { startsWith: name.toUpperCase() } },
    { approvedTitle: contains },
    { approvedText: contains },
    { complianceAssessment: { system: { name: contains } } },
    { complianceAssessment: { system: { mergedInto: { name: contains } } } },
    { complianceAssessment: { campaign: { name: contains } } },
  ]
}

const updatedAt = (source: AssessmentSource) => source.versions.at(-1)?.updatedAt.getTime() ?? 0

const approvedOf = (source: AssessmentSource) =>
  source.versions.find((v) => v.versionNo === source.approvedVersionNo)

/** body가 null이면 진행만 보는 사람이다 */
function matchAssessment(
  source: AssessmentSource,
  terms: readonly TermNames[],
  body: CmpBody | null,
): AssessmentMatch | null {
  const version = approvedOf(source)
  const assessment = source.complianceAssessment
  if (!version || !assessment) return null
  const system = assessment.system.mergedInto ?? assessment.system
  const found = matchTerms(terms, {
    code: source.code,
    title: version.title,
    names: [assessment.system.name, system.name, assessment.campaign?.name ?? ''],
    parts: (body?.items ?? []).map((i) => ({ key: i.key, text: i.judgment.note })),
  })
  if (!found) return null
  return {
    citation: `${source.code}@v${version.versionNo}`,
    title: version.title,
    system: system.name,
    division: source.divisions[0]?.division.code ?? '',
    grade: version.complianceVersion?.grade ?? null,
    rate: version.complianceVersion?.rate ?? null,
    progressOnly: body === null,
    ...found,
  }
}

/**
 * 다른 영역(007 AI 권고)이 쓰는 컴플라이언스 공개 서비스. 영업은 결과(등급·준수율)만 받고 판정 의견은 받지 않는다(006 FR-041).
 * 승인(또는 예외 승인)된 평가만 다룬다.
 */
@Injectable()
export class AssessmentDigests {
  constructor(
    @Inject(AssessmentQueries) private readonly queries: AssessmentQueries,
    @Inject(AssessmentViews) private readonly views: AssessmentViews,
    @Inject(Database) private readonly db: Database,
  ) {}

  async search(actor: Subject, input: { q?: string; limit: number }): Promise<AssessmentHit[]> {
    const page = await this.queries.search(actor, {
      ...(input.q ? { q: input.q } : {}),
      page: 1,
      limit: input.limit * 2,
    })
    const approved = await this.approvedVersions(page.items.map((i) => i.code))
    return page.items
      .flatMap((i) => {
        const versionNo = approved.get(i.code)
        return versionNo
          ? [
              {
                citation: `${i.code}@v${versionNo}`,
                title: i.title,
                system: i.system.name,
                division: i.system.division,
                grade: i.grade,
                rate: i.rate,
                progressOnly: !i.full,
              },
            ]
          : []
      })
      .slice(0, input.limit)
  }

  /**
   * 여러 낱말로 승인된 평가를 찾는다(070). 판정 의견은 볼 수 있는 사람에게만 대조하고, 진행만 보는 사람은
   * 코드·제목·시스템·회차 이름으로 안 맞으면 결과에 나오지 않는다. 자가 점검 의견과 예외 사유는 찾지 않는다.
   */
  async searchTerms(actor: Subject, terms: readonly TermNames[]): Promise<AssessmentMatch[]> {
    const sources = await this.views.sources({
      approvedVersionNo: { not: null },
      lifecycle: 'active',
      complianceAssessment: { isNot: null },
      OR: terms.flat().flatMap(mentions),
    })
    const seen = sources.flatMap((source) => {
      const access = this.views.access(actor, source)
      return access ? [{ source, access }] : []
    })
    const bodies = await this.approvedBodies(seen.filter((s) => s.access === 'full').map((s) => s.source))
    return seen
      .sort((a, b) => updatedAt(b.source) - updatedAt(a.source))
      .flatMap(({ source }) => matchAssessment(source, terms, bodies.get(source.id) ?? null) ?? [])
  }

  private async approvedBodies(sources: readonly AssessmentSource[]): Promise<Map<string, CmpBody>> {
    const rows = await this.db.client.artifactVersion.findMany({
      where: { id: { in: sources.flatMap((s) => approvedOf(s)?.id ?? []) } },
      select: { artifactId: true, body: true },
    })
    return new Map(rows.map((r) => [r.artifactId, parseBody(r.body)]))
  }

  /** 볼 수 없거나 승인본이 아니면 null */
  async digest(actor: Subject, code: string, versionNo: number): Promise<AssessmentDigest | null> {
    const approved = (await this.approvedVersions([code])).get(code)
    if (approved !== versionNo) return null
    const detail = await orNullIfMissing(this.views.detail(actor, code))
    if (!detail) return null
    const base = {
      citation: `${code}@v${versionNo}`,
      title: detail.title,
      system: detail.system.name,
      division: detail.system.division,
      grade: detail.grade,
      rate: detail.rate,
    }
    if (detail.kind === 'progress') return { ...base, level: 'progress', items: [] }
    const version = await this.views.versionView(actor, code, versionNo)
    return {
      ...base,
      level: 'full',
      items: version.items.map((item) => ({
        key: item.key,
        question: item.question,
        judgment: item.judgment.value,
        note: item.judgment.note.slice(0, NOTE_MAX),
        exception: item.exception !== null,
      })),
    }
  }

  private async approvedVersions(codes: readonly string[]): Promise<Map<string, number>> {
    const rows = await this.db.client.artifact.findMany({
      where: { code: { in: [...codes] }, type: 'CMP', approvedVersionNo: { not: null }, lifecycle: 'active' },
      select: { code: true, approvedVersionNo: true },
    })
    return new Map(rows.flatMap((r) => (r.approvedVersionNo ? [[r.code, r.approvedVersionNo] as const] : [])))
  }
}
