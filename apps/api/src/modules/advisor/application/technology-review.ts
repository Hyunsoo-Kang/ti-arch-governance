import { Inject, Injectable } from '@nestjs/common'
import type { DivisionCode } from '../../../shared/authz/index.js'
import { BaselineConformance } from '../../baselines/index.js'
import { TechnologyService } from '../../taxonomy/index.js'
import { intelKey, TechIntelReader } from '../../tech-intel/index.js'
import type { BaselineVerdict, StoredAdvice, StoredClaim } from '../domain/advice.js'
import { isVersionToken } from '../domain/tech-name.js'
import { intelFacts } from './current-state.js'
import { judgeTechnologies, type TechJudgment, type TechVerdict } from './tech-verdict.js'
import { citationBase } from './tools/tool-kit.js'

const RETIRED = new Set(['forbidden', 'sunset_overdue'])
const ACCEPTED = new Set(['standard', 'allowed'])

interface ReviewInput {
  divisionCode: string
  /** 요청 프로젝트 고객사(053) */
  clientId?: string | null
  requirement: string
  seen: Set<string>
}

/**
 * 요구사항에서 기술 이름 후보(낱말·두 낱말 묶음, 최대 300개). 두 낱말 뒤에 버전이 오면 세 낱말도 —
 * "Oracle DB 19c"를 버전째 판정하려고
 */
export function techCandidates(text: string): string[] {
  const tokens = text.match(/[A-Za-z0-9][A-Za-z0-9.+#-]*|[가-힣]+/g) ?? []
  const out = new Set<string>()
  for (let i = 0; i < tokens.length && out.size < 300; i++) {
    const a = tokens[i] ?? ''
    if (a.length >= 2) out.add(a)
    const b = tokens[i + 1]
    if (b) out.add(`${a} ${b}`)
    const c = tokens[i + 2]
    if (b && c && isVersionToken(c)) out.add(`${a} ${b} ${c}`)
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
    const judged = await judgeTechnologies(
      { technologies: this.technologies, baselines: this.baselines },
      input.divisionCode as DivisionCode,
      [
        ...claims.map((c) => ({ name: c.technology?.name ?? '', version: c.technology?.version })),
        ...candidates.map((name) => ({ name })),
      ],
      input.clientId ? [input.clientId] : [],
    )
    // 기술마다 이미 다룬 버전 — 같은 기술이라도 다른 버전이 금지면 따로 짚는다
    const covered = new Set<string>()
    claims.forEach((claim, i) => {
      const j = judged[i]
      if (j) this.judgeClaim(claim, j, covered, input.seen)
    })
    for (const j of judged.slice(claims.length)) {
      const { tech, entry, verdict, version } = j
      // 버전 없이 버전 범위 항목에 걸린 판정은 그 버전 얘기가 아닐 수 있어 시스템 주장으로 세우지 않는다
      if (!tech || !entry || j.versionUnclear || !RETIRED.has(verdict)) continue
      const key = `${tech.id}@${version ?? ''}`
      if (covered.has(key) || covered.has(`${tech.id}@`)) continue
      covered.add(key)
      input.seen.add(citationBase(entry.citation))
      claims.push(
        missedRetiredClaim(
          `T-${claims.length + 1}`,
          { tech, version },
          entry.citation,
          entry.versionLabel,
          verdict,
        ),
      )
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

  private judgeClaim(claim: StoredClaim, j: TechJudgment, covered: Set<string>, seen: Set<string>): void {
    if (!claim.technology) return
    const { tech, entry, verdict, version } = j
    if (tech) {
      claim.technology = { id: tech.id, name: tech.name, version }
      covered.add(`${tech.id}@${version ?? ''}`)
    }
    if (!entry) {
      claim.basis = 'ai_opinion'
      claim.baselineVerdict = null
      return
    }
    claim.basis = 'baseline'
    claim.baselineVerdict = {
      status: verdict as BaselineVerdict['status'],
      item: entry.citation,
      versions: entry.versionLabel,
      ...(j.versionUnclear ? { versionUnclear: true } : {}),
    }
    // 버전을 모르고 판정한 것이면 입장과 판정이 어긋나 보여도 다른 버전 얘기일 수 있다
    claim.conflict =
      !j.versionUnclear &&
      ((claim.stance === 'recommend' && RETIRED.has(verdict)) ||
        (claim.stance === 'avoid' && ACCEPTED.has(verdict)))
    if (!claim.citations.some((c) => c.ref === entry.citation))
      claim.citations.unshift({ ref: entry.citation, verdict: 'removed' })
    seen.add(citationBase(entry.citation))
  }
}

function missedRetiredClaim(
  key: string,
  { tech, version }: { tech: { id: string; name: string }; version: string | null },
  citation: string,
  versions: string,
  verdict: TechVerdict,
): StoredClaim {
  const label = version ? `${tech.name} ${version}` : tech.name
  return {
    key,
    statement: `${label}은(는) 이 부문 기준선에서 ${verdict === 'forbidden' ? '금지' : '기한이 지난 퇴출 예정'}입니다.`,
    rationale: '요구사항에 나온 기술을 시스템이 기준선과 대조했습니다.',
    confidence: 'high',
    stance: 'avoid',
    technology: { id: tech.id, name: tech.name, version },
    basis: 'baseline',
    baselineVerdict: { status: verdict as BaselineVerdict['status'], item: citation, versions },
    conflict: false,
    citations: [{ ref: citation, verdict: 'removed' }],
    sourceRefs: [],
    grounded: false,
  }
}
