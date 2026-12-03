import { Inject, Injectable } from '@nestjs/common'
import type { DivisionCode } from '../../../shared/authz/index.js'
import { BaselineConformance } from '../../baselines/index.js'
import { TechnologyService } from '../../taxonomy/index.js'
import type { BaselineVerdict, StoredAdvice, StoredClaim } from '../domain/advice.js'
import { verdictOf } from './tools/research-tools.js'
import { citationBase } from './tools/tool-kit.js'

const RETIRED = new Set(['forbidden', 'sunset_overdue'])
const ACCEPTED = new Set(['standard', 'allowed'])

/** 요구사항에서 기술 이름 후보(낱말·두 낱말 묶음, 최대 300개) */
export function techCandidates(text: string): string[] {
  const tokens = text.match(/[A-Za-z0-9][A-Za-z0-9.+#-]*|[가-힣]+/g) ?? []
  const out = new Set<string>()
  for (let i = 0; i < tokens.length && out.size < 300; i++) {
    const a = tokens[i] ?? ''
    if (a.length >= 2) out.add(a)
    const b = tokens[i + 1]
    if (b) out.add(`${a} ${b}`)
  }
  return [...out]
}

/**
 * 기술 권고 후처리(FR-003, research R2·agent-tools "뒤"). 기준선 판정은 시스템이 정하고 AI 의견과 구분한다.
 * - 각 기술 주장에 기준선 판정·근거 항목을 붙이고, AI 입장과 다르면 conflict
 * - 요구사항에 나온 금지·기한 지난 퇴출 예정 기술을 AI가 빠뜨렸으면 시스템 주장으로 더한다(SC-005)
 * 시스템이 붙인 기준선 인용은 시스템 판정이라 인용 검증의 seen에 더한다.
 */
@Injectable()
export class TechnologyReview {
  constructor(
    @Inject(TechnologyService) private readonly technologies: TechnologyService,
    @Inject(BaselineConformance) private readonly baselines: BaselineConformance,
  ) {}

  async apply(
    advice: StoredAdvice,
    input: { divisionCode: string; requirement: string; seen: Set<string> },
  ): Promise<void> {
    const claims = advice.sections.technologies
    const names = [
      ...new Set([
        ...claims.flatMap((c) => (c.technology ? [c.technology.name] : [])),
        ...techCandidates(input.requirement),
      ]),
    ]
    const matched = await this.technologies.matchNames(names)
    const ids = [...new Set([...matched.values()].map((t) => t.id))]
    const levels = await this.baselines.levels({
      divisionCode: input.divisionCode as DivisionCode,
      technologyIds: ids,
    })
    const judged = (name: string) => {
      const tech = matched.get(name)
      const entry = tech ? levels.get(tech.id) : undefined
      return { tech, entry, verdict: verdictOf(entry) }
    }
    const covered = new Set<string>()
    for (const claim of claims) {
      if (!claim.technology) continue
      const { tech, entry, verdict } = judged(claim.technology.name)
      if (tech) {
        claim.technology = { id: tech.id, name: tech.name }
        covered.add(tech.id)
      }
      if (!entry) {
        claim.basis = 'ai_opinion'
        claim.baselineVerdict = null
        continue
      }
      claim.basis = 'baseline'
      claim.baselineVerdict = { status: verdict as BaselineVerdict['status'], item: entry.citation }
      claim.conflict =
        (claim.stance === 'recommend' && RETIRED.has(verdict)) ||
        (claim.stance === 'avoid' && ACCEPTED.has(verdict))
      if (!claim.citations.some((c) => c.ref === entry.citation))
        claim.citations.unshift({ ref: entry.citation, verdict: 'removed' })
      input.seen.add(citationBase(entry.citation))
    }
    for (const name of techCandidates(input.requirement)) {
      const { tech, entry, verdict } = judged(name)
      if (!tech || !entry || covered.has(tech.id) || !RETIRED.has(verdict)) continue
      covered.add(tech.id)
      input.seen.add(citationBase(entry.citation))
      const claim: StoredClaim = {
        key: `T-${claims.length + 1}`,
        statement: `${tech.name}은(는) 이 부문 기준선에서 ${verdict === 'forbidden' ? '금지' : '기한이 지난 퇴출 예정'} 기술입니다.`,
        rationale: '요구사항에 나온 기술을 시스템이 기준선과 대조했습니다.',
        confidence: 'high',
        stance: 'avoid',
        technology: { id: tech.id, name: tech.name },
        basis: 'baseline',
        baselineVerdict: { status: verdict as BaselineVerdict['status'], item: entry.citation },
        conflict: false,
        citations: [{ ref: entry.citation, verdict: 'removed' }],
        sourceRefs: [],
        grounded: false,
      }
      claims.push(claim)
    }
  }
}
