import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { GetArtifactQuery, GetVersionQuery, parseCitation } from '../../artifacts/index.js'
import { BaselineConformance } from '../../baselines/index.js'
import { AssessmentDigests } from '../../compliance/index.js'
import { ReviewDigests } from '../../gate-reviews/index.js'
import { orNullIfMissing } from '../../../shared/errors/missing.js'

/** 에이전트에 보낼 산출물 요약(research R6). 승인본만, 요청자 권한으로 */
export interface ArtifactDigest {
  citation: string
  type: string
  title: string
  divisions: string[]
  project: { code: string; division: string; name: string } | null
  /** 화면에서 이 버전이 지금도 현재 승인본인지 */
  current: boolean
  currentVersionNo: number | null
  /** 이 버전에 있는 항목 키(`#n`·`C-n`·`F-n`·`K-n`·`B-n`) — 인용 검증 */
  itemKeys: string[]
  /** 영업처럼 결과만 볼 수 있으면 progress */
  level: 'full' | 'progress'
  content: unknown
}

type DigestBase = Pick<ArtifactDigest, 'citation' | 'divisions' | 'project' | 'current' | 'currentVersionNo'>

interface VersionRef {
  code: string
  versionNo: number
}

const TEXT_MAX = 1500

/** 본문 JSON에서 길게 늘어진 문자열을 잘라 도구 출력 크기를 줄인다 */
function compact(value: unknown, depth = 0): unknown {
  if (typeof value === 'string') return value.length > TEXT_MAX ? `${value.slice(0, TEXT_MAX)}…` : value
  if (Array.isArray(value)) return value.slice(0, 40).map((v) => compact(v, depth + 1))
  if (value && typeof value === 'object' && depth < 6)
    return Object.fromEntries(
      Object.entries(value).flatMap(([k, v]) =>
        v === null || v === '' || (Array.isArray(v) && v.length === 0) ? [] : [[k, compact(v, depth + 1)]],
      ),
    )
  return depth < 6 ? value : undefined
}

@Injectable()
export class ArtifactDigests {
  constructor(
    @Inject(GetArtifactQuery) private readonly artifacts: GetArtifactQuery,
    @Inject(GetVersionQuery) private readonly versions: GetVersionQuery,
    @Inject(BaselineConformance) private readonly baselines: BaselineConformance,
    @Inject(ReviewDigests) private readonly reviews: ReviewDigests,
    @Inject(AssessmentDigests) private readonly assessments: AssessmentDigests,
  ) {}

  /**
   * `CODE@vN`의 요약. 볼 수 없거나 승인되지 않았으면 null(존재 여부를 구분하지 않는다, FR-006).
   * 리뷰·평가는 영역 공개 서비스로 읽어 영업에게는 결과만 낸다.
   */
  async digest(actor: Subject, citation: string): Promise<ArtifactDigest | null> {
    const parsed = parseCitation(citation)
    if (!parsed) return null
    const detail = await orNullIfMissing(this.artifacts.execute(actor, parsed.code))
    const versionRow = detail?.versions.find((v) => v.versionNo === parsed.versionNo)
    const head = detail && versionRow?.approvedAt ? detail : null
    const base: DigestBase = {
      citation,
      divisions: head?.divisions.map((d) => d.code) ?? [],
      project: head?.project
        ? { code: head.project.code, division: head.project.division, name: head.project.name }
        : null,
      current: head?.approvedVersionNo === parsed.versionNo,
      currentVersionNo: head?.approvedVersionNo ?? null,
    }
    const type = parsed.code.slice(0, 3)
    if (type === 'REV') return this.reviewDigest(actor, parsed, base)
    if (type === 'CMP') return this.assessmentDigest(actor, parsed, base)
    if (!head || !versionRow) return null
    return this.approvedDigest(actor, parsed, type, base)
  }

  private async reviewDigest(
    actor: Subject,
    ref: VersionRef,
    base: DigestBase,
  ): Promise<ArtifactDigest | null> {
    const review = await this.reviews.digest(actor, ref.code, ref.versionNo)
    if (!review) return null
    const { title, checklist, findings, level, system, division, gate, result } = review
    return {
      ...base,
      divisions: base.divisions.length > 0 ? base.divisions : [review.division],
      current: true,
      currentVersionNo: ref.versionNo,
      type: 'REV',
      title,
      level,
      itemKeys: [...checklist.map((c) => c.key), ...findings.map((f) => f.key)],
      content: { system: system.name, division, gate, result, checklist, findings },
    }
  }

  private async assessmentDigest(
    actor: Subject,
    ref: VersionRef,
    base: DigestBase,
  ): Promise<ArtifactDigest | null> {
    const assessment = await this.assessments.digest(actor, ref.code, ref.versionNo)
    if (!assessment) return null
    const { title, items, level, system, division, grade, rate } = assessment
    return {
      ...base,
      divisions: base.divisions.length > 0 ? base.divisions : [assessment.division],
      current: true,
      currentVersionNo: ref.versionNo,
      type: 'CMP',
      title,
      level,
      itemKeys: items.map((i) => i.key),
      content: { system, division, grade, rate, items },
    }
  }

  private async approvedDigest(
    actor: Subject,
    ref: VersionRef,
    type: string,
    base: DigestBase,
  ): Promise<ArtifactDigest | null> {
    const version = await orNullIfMissing(this.versions.execute(actor, ref.code, ref.versionNo))
    if (!version) return null
    const items = type === 'BSL' ? await this.baselines.citableItems(ref.code, ref.versionNo) : []
    return {
      ...base,
      type,
      title: version.title,
      level: 'full',
      itemKeys: items.filter((i) => i.code === ref.code).map((i) => `#${i.itemNo}`),
      content:
        type === 'BSL'
          ? {
              summary: version.summary,
              items: items.map((i) => ({
                citation: i.citation,
                technology: i.technology.name,
                level: i.level,
                versions: i.versionLabel || undefined,
                sunsetOn: i.sunsetOn ?? undefined,
              })),
            }
          : { summary: version.summary, body: compact(version.body) },
    }
  }
}

/** 한 요청 안에서 같은 산출물 요약을 한 번만 읽는다 */
export function cachedDigests(
  digests: Pick<ArtifactDigests, 'digest'>,
  actor: Subject,
): (base: string) => Promise<ArtifactDigest | null> {
  const cache = new Map<string, Promise<ArtifactDigest | null>>()
  return (base) => {
    let found = cache.get(base)
    if (!found) {
      found = digests.digest(actor, base)
      cache.set(base, found)
    }
    return found
  }
}
