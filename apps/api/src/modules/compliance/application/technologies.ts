import { Inject, Injectable } from '@nestjs/common'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { BaselineConformance } from '../../baselines/index.js'
import { AdrExceptions } from '../../decisions/index.js'
import { ReviewEvidence } from '../../gate-reviews/index.js'
import { TechnologyService } from '../../taxonomy/index.js'
import { reconcileBaselineItems } from '../domain/baseline-items.js'
import { type CmpBody, TECHNOLOGIES_MAX, type TechnologyRow } from '../domain/cmp-body.js'
import type { SystemRow } from '../infrastructure/prisma-assessment.repository.js'

export interface TechnologyChange {
  add?: readonly string[] | undefined
  remove?: readonly { technologyId: string; reason: string }[] | undefined
}

function invalid(field: string, message: string): DomainError {
  return new DomainError('validation', message, { errors: [{ field, message }] })
}

/**
 * 사용 기술과 기준선 대조(US4, FR-019~FR-022, research C8·C9).
 * - 초기값 = ADR 관련 기술 ∪ 리뷰 주요 사용 기술(출처는 처음 나온 곳).
 * - 저장할 때 시스템 부문 기준선으로 다시 대조해 B-n 항목과 ADR 예외 후보를 맞춘다.
 */
@Injectable()
export class Technologies {
  constructor(
    @Inject(AdrExceptions) private readonly adrs: AdrExceptions,
    @Inject(ReviewEvidence) private readonly reviews: ReviewEvidence,
    @Inject(BaselineConformance) private readonly conformance: BaselineConformance,
    @Inject(TechnologyService) private readonly technologies: TechnologyService,
  ) {}

  /** 초기 사용 기술(FR-019). 권한과 무관하게 시스템 판정용으로 모은다 */
  async initial(systemId: string): Promise<TechnologyRow[]> {
    const rows: TechnologyRow[] = []
    const seen = new Set<string>()
    for (const adr of await this.adrs.forSystem(systemId))
      for (const id of adr.technologyIds)
        if (!seen.has(id)) {
          seen.add(id)
          rows.push({ technologyId: id, source: 'adr', from: adr.citation })
        }
    for (const review of await this.reviews.forSystem(systemId, null))
      for (const id of review.technologyIds)
        if (!seen.has(id)) {
          seen.add(id)
          rows.push({ technologyId: id, source: 'review', from: review.citation })
        }
    const resolved = await this.technologies.resolve(rows.map((r) => r.technologyId))
    const unique = new Map<string, TechnologyRow>()
    for (const row of rows) {
      const tech = resolved.get(row.technologyId)
      if (tech && !unique.has(tech.id)) unique.set(tech.id, { ...row, technologyId: tech.id })
    }
    return [...unique.values()].slice(0, TECHNOLOGIES_MAX)
  }

  /** 기술 추가·삭제(삭제는 사유 필수, FR-019). 새로 고르는 사용 중지 기술은 거부한다 */
  async apply(body: CmpBody, change: TechnologyChange): Promise<CmpBody> {
    let technologies = [...body.technologies]
    let removed = [...body.removedTechnologies]
    for (const [i, r] of (change.remove ?? []).entries()) {
      if (!technologies.some((t) => t.technologyId === r.technologyId))
        throw invalid(`technologies.remove.${i}`, '목록에 없는 기술입니다')
      const reason = r.reason.trim()
      if (reason.length < 5 || reason.length > 500)
        throw invalid(`technologies.remove.${i}.reason`, '삭제 사유를 5~500자로 적어 주세요')
      technologies = technologies.filter((t) => t.technologyId !== r.technologyId)
      removed = [
        ...removed.filter((x) => x.technologyId !== r.technologyId),
        { technologyId: r.technologyId, reason },
      ]
    }
    const add = [...new Set(change.add ?? [])]
    const resolved = await this.technologies.resolve(add)
    add.forEach((id, i) => {
      const tech = resolved.get(id)
      if (!tech) throw invalid(`technologies.add.${i}`, '기술 목록에 없는 기술입니다')
      if (technologies.some((t) => t.technologyId === tech.id)) return
      if (!tech.active) throw invalid(`technologies.add.${i}`, '사용 중지된 기술은 새로 고를 수 없습니다')
      technologies.push({ technologyId: tech.id, source: 'manual' })
      removed = removed.filter((x) => x.technologyId !== tech.id)
    })
    if (technologies.length > TECHNOLOGIES_MAX)
      throw invalid('technologies', `사용 기술은 ${TECHNOLOGIES_MAX}개까지입니다`)
    return { ...body, technologies, removedTechnologies: removed }
  }

  /** 기준선 대조(FR-020·FR-021): 시스템 부문 기준선과 맞춰 baselineItems·B-n 항목을 다시 계산한다 */
  async reconcile(body: CmpBody, system: SystemRow): Promise<CmpBody> {
    const conflicts = await this.conflicts(body, system)
    const candidates = await this.candidates(system.id)
    const result = reconcileBaselineItems({
      previous: body.baselineItems,
      nextNo: body.nextBaselineNo,
      conflicts,
      candidates: (technologyId, citation) => candidates.get(`${technologyId}|${citation}`),
      items: body.items,
    })
    return {
      ...body,
      baselineItems: result.baselineItems,
      nextBaselineNo: result.nextNo,
      items: result.items,
    }
  }

  /** 마지막 승인 직전 재검사(FR-029): 저장된 대조 이후 새 어긋남이 생겼는지 */
  async staleConflicts(body: CmpBody, system: SystemRow): Promise<string[]> {
    const known = new Set(body.baselineItems.map((b) => `${b.technologyId}|${b.citation}`))
    return (await this.conflicts(body, system))
      .filter((c) => !known.has(`${c.technologyId}|${c.citation}`))
      .map((c) => c.citation)
  }

  private conflicts(body: CmpBody, system: SystemRow) {
    return this.conformance.check({
      divisionCodes: [system.divisionCode],
      technologyIds: body.technologies.map((t) => t.technologyId),
    })
  }

  /** (기술, 기준선 인용) → 그 어긋남을 예외로 채택한 승인 ADR 인용 */
  private async candidates(systemId: string): Promise<Map<string, string>> {
    const map = new Map<string, string>()
    for (const adr of await this.adrs.forSystem(systemId))
      for (const c of adr.exception?.conflicts ?? [])
        if (!map.has(`${c.technologyId}|${c.citation}`))
          map.set(`${c.technologyId}|${c.citation}`, adr.citation)
    return map
  }
}
