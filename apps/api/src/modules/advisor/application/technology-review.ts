import { Inject, Injectable } from '@nestjs/common'
import type { DivisionCode } from '../../../shared/authz/index.js'
import { BaselineConformance } from '../../baselines/index.js'
import { TechnologyService } from '../../taxonomy/index.js'
import { intelKey, TechIntelReader } from '../../tech-intel/index.js'
import type { BaselineVerdict, StoredAdvice, StoredClaim } from '../domain/advice.js'
import { intelFacts } from './current-state.js'
import { verdictOf } from './tools/research-tools.js'
import { citationBase } from './tools/tool-kit.js'

const RETIRED = new Set(['forbidden', 'sunset_overdue'])
const ACCEPTED = new Set(['standard', 'allowed'])

interface ReviewInput {
  divisionCode: string
  requirement: string
  seen: Set<string>
}

type MapValue<M> = M extends Map<string, infer V> ? V : never
type MatchedTech = MapValue<Awaited<ReturnType<TechnologyService['matchNames']>>>
type LevelEntry = MapValue<Awaited<ReturnType<BaselineConformance['levels']>>>
type Judge = (name: string) => {
  tech: MatchedTech | undefined
  entry: LevelEntry | undefined
  verdict: ReturnType<typeof verdictOf>
}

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
 * - 047: 기술 동향이 아는 기술이면 공개 정보 사실(최신 버전 등)을 붙인다 — 사내 기록이 없어도 근거가 된다
 */
@Injectable()
export class TechnologyReview {
  constructor(
    @Inject(TechnologyService) private readonly technologies: TechnologyService,
    @Inject(BaselineConformance) private readonly baselines: BaselineConformance,
    @Inject(TechIntelReader) private readonly intel: TechIntelReader,
  ) {}

  async apply(advice: StoredAdvice, input: ReviewInput): Promise<void> {
    const claims = advice.sections.technologies
    const candidates = techCandidates(input.requirement)
    const judge = await this.judge(input.divisionCode, [
      ...claims.flatMap((c) => (c.technology ? [c.technology.name] : [])),
      ...candidates,
    ])
    const covered = new Set<string>()
    for (const claim of claims) this.judgeClaim(claim, judge, covered, input.seen)
    for (const name of candidates) {
      const { tech, entry, verdict } = judge(name)
      if (!tech || !entry || covered.has(tech.id) || !RETIRED.has(verdict)) continue
      covered.add(tech.id)
      input.seen.add(citationBase(entry.citation))
      claims.push(missedRetiredClaim(`T-${claims.length + 1}`, tech, entry.citation, verdict))
    }
    await this.attachFacts(claims)
  }

  private async attachFacts(claims: StoredClaim[]): Promise<void> {
    const ids = [...new Set(claims.flatMap((c) => (c.technology?.id ? [c.technology.id] : [])))]
    const summaries = await this.intel.summaries(
      ids.map((technologyId) => ({ technologyId, minVersion: null })),
    )
    for (const claim of claims) {
      const view = claim.technology?.id ? summaries.get(intelKey(claim.technology.id, null)) : undefined
      const facts = view ? intelFacts({ intel: view }) : []
      if (facts.length > 0) claim.facts = facts
    }
  }

  private async judge(divisionCode: string, names: readonly string[]): Promise<Judge> {
    const matched = await this.technologies.matchNames([...new Set(names)])
    const levels = await this.baselines.levels({
      divisionCode: divisionCode as DivisionCode,
      technologyIds: [...new Set([...matched.values()].map((t) => t.id))],
    })
    return (name) => {
      const tech = matched.get(name)
      const entry = tech ? levels.get(tech.id) : undefined
      return { tech, entry, verdict: verdictOf(entry) }
    }
  }

  private judgeClaim(claim: StoredClaim, judge: Judge, covered: Set<string>, seen: Set<string>): void {
    if (!claim.technology) return
    const { tech, entry, verdict } = judge(claim.technology.name)
    if (tech) {
      claim.technology = { id: tech.id, name: tech.name }
      covered.add(tech.id)
    }
    if (!entry) {
      claim.basis = 'ai_opinion'
      claim.baselineVerdict = null
      return
    }
    claim.basis = 'baseline'
    claim.baselineVerdict = { status: verdict as BaselineVerdict['status'], item: entry.citation }
    claim.conflict =
      (claim.stance === 'recommend' && RETIRED.has(verdict)) ||
      (claim.stance === 'avoid' && ACCEPTED.has(verdict))
    if (!claim.citations.some((c) => c.ref === entry.citation))
      claim.citations.unshift({ ref: entry.citation, verdict: 'removed' })
    seen.add(citationBase(entry.citation))
  }
}

function missedRetiredClaim(
  key: string,
  tech: { id: string; name: string },
  citation: string,
  verdict: ReturnType<typeof verdictOf>,
): StoredClaim {
  return {
    key,
    statement: `${tech.name}은(는) 이 부문 기준선에서 ${verdict === 'forbidden' ? '금지' : '기한이 지난 퇴출 예정'} 기술입니다.`,
    rationale: '요구사항에 나온 기술을 시스템이 기준선과 대조했습니다.',
    confidence: 'high',
    stance: 'avoid',
    technology: { id: tech.id, name: tech.name },
    basis: 'baseline',
    baselineVerdict: { status: verdict as BaselineVerdict['status'], item: citation },
    conflict: false,
    citations: [{ ref: citation, verdict: 'removed' }],
    sourceRefs: [],
    grounded: false,
  }
}
