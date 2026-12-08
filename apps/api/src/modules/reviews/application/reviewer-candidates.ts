import { Inject, Injectable } from '@nestjs/common'
import { ARCHITECT_AREAS, DIVISION_CODES, type DivisionCode } from '../../../shared/authz/index.js'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { ArchitectDirectory, type ArchitectEntry } from '../../users/index.js'
import { missingCoverage } from '../domain/review.js'
import type { ApprovalStage } from '../domain/stages.js'
import type { ReviewProfile } from './review-profile.js'
import { type Artifact, ReviewSupport, type Version } from './review-support.js'

export type StageLine = (ApprovalStage & { candidates: ArchitectEntry[] })[]

function uniqueByUser(entries: Iterable<ArchitectEntry>): ArchitectEntry[] {
  const found = new Map<string, ArchitectEntry>()
  for (const a of entries) if (!found.has(a.userId)) found.set(a.userId, a)
  return [...found.values()]
}

export function canHoldStage(line: StageLine, order: number, userId: string): boolean {
  return line.find((s) => s.order === order)?.candidates.some((c) => c.userId === userId) ?? false
}

export function stageReviewerInvalid(line: StageLine, order: number): DomainError {
  const stage = line.find((s) => s.order === order)
  return new DomainError('stage-reviewer-invalid', `${stage?.name ?? order} 단계를 맡을 수 없는 결재자`, {
    data: { stages: [order] },
  })
}

@Injectable()
export class ReviewerCandidates {
  constructor(
    @Inject(ArchitectDirectory) private readonly architects: ArchitectDirectory,
    @Inject(ReviewSupport) private readonly support: ReviewSupport,
  ) {}

  async candidatesFor(
    profile: ReviewProfile,
    artifact: Artifact,
    version: Version,
    exclude?: readonly string[],
  ) {
    const area = await this.support.areaOf(profile, artifact)
    const scope = profile.scopeOf(version.body)
    const editors = (await this.support.editorsOf(version)) ?? []
    const code = artifact.snapshot.code
    const others = (await profile.excludedReviewers?.(version, code)) ?? []
    const excluded = new Set([...(exclude ?? [version.createdBy, ...editors]), ...others])
    const requirements = await this.support.requirementsOf(profile, version, code)
    // 요건을 채우는 다른 영역 아키텍트도 후보가 된다(예: TA 기준선과 어긋난 AA 결정)
    const members = await Promise.all(
      requirements.map((r) => this.architects.architects(r.area, r.divisions)),
    )
    const all = uniqueByUser([...(await this.architects.architects(area, scope)), ...members.flat()])
    return (
      all
        // 관리자는 자기가 쓰거나 고친 버전도 검토한다
        .filter((a) => a.admin === true || !excluded.has(a.userId))
        .map((a) => ({
          ...a,
          meets: requirements
            .filter((_, i) => members[i]?.some((m) => m.userId === a.userId))
            .map((r) => r.key),
        }))
    )
  }

  async divisionsOf(profile: ReviewProfile, artifact: Artifact, userIds: readonly string[]) {
    const area = await this.support.areaOf(profile, artifact)
    const all = await this.architects.architects(area, DIVISION_CODES)
    return new Map<string, DivisionCode[]>(
      all.filter((a) => userIds.includes(a.userId)).map((a) => [a.userId, a.divisionCodes]),
    )
  }

  async validReviewers(
    profile: ReviewProfile,
    artifact: Artifact,
    version: Version,
    reviewerIds: readonly string[],
    exclude?: readonly string[],
  ): Promise<string[]> {
    const candidates = await this.candidatesFor(profile, artifact, version, exclude)
    if (candidates.length === 0) throw new DomainError('no-reviewer', '검토할 수 있는 아키텍트가 없음')
    const unique = [...new Set(reviewerIds)]
    if (unique.length === 0 || unique.some((id) => !candidates.some((c) => c.userId === id)))
      throw new DomainError('validation', '검토자 오류', {
        errors: [{ field: 'reviewerIds', message: '검토 자격이 있는 아키텍트만 지정할 수 있습니다' }],
      })
    // 부문 덮개는 검토 영역 아키텍트만 센다(요건으로 들어온 다른 영역 검토자는 제외)
    const map = await this.divisionsOf(profile, artifact, unique)
    const missing = missingCoverage(
      profile.scopeOf(version.body),
      unique.map((userId) => ({ userId, decision: 'pending', removed: false })),
      map,
    )
    if (missing.length > 0)
      throw new DomainError('validation', '부문 검토자 부족', {
        errors: [{ field: 'reviewerIds', message: `${missing.join(', ')} 부문 검토자가 필요합니다` }],
      })
    return unique
  }

  async stageLine(
    profile: ReviewProfile,
    version: Version,
    code: string,
    exclude: readonly string[],
  ): Promise<StageLine> {
    if (!profile.approvalStages) throw new DomainError('conflict', '단계 결재를 쓰지 않는 산출물')
    const { stages, divisions } = await profile.approvalStages(version, code)
    const editors = (await this.support.editorsOf(version)) ?? []
    const others = (await profile.excludedReviewers?.(version, code)) ?? []
    const excluded = new Set([version.createdBy, ...editors, ...others, ...exclude])
    return Promise.all(
      stages.map(async (stage) => {
        const found: ArchitectEntry[] = []
        for (const area of stage.area ? [stage.area] : ARCHITECT_AREAS)
          found.push(...(await this.architects.architects(area, divisions)))
        return {
          ...stage,
          candidates: uniqueByUser(found).filter((a) => a.admin === true || !excluded.has(a.userId)),
        }
      }),
    )
  }
}
