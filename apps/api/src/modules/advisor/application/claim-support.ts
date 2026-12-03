import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { formatCitation, parseItemCitation } from '../../artifacts/index.js'
import { allClaims, type ClaimSupport, type StoredAdvice } from '../domain/advice.js'
import { DivisionDirectory } from '../infrastructure/division-directory.js'
import { type ArtifactDigest, ArtifactDigests, cachedDigests } from './artifact-digest.js'
import type { StoredChatAnswer } from './chat-verifier.js'
import { JudgeGate } from './judge-gate.js'
import { type JudgeQuestion, round3 } from './judge.js'
import { NOUL_NO, NOUL_YES, SUPPORT_DEADLINE_MS } from './judge-thresholds.js'
import { withDeadline } from './deadline.js'

export type SupportLevel = 'supported' | 'check' | 'weak'

export function supportLevel(probability: number): SupportLevel {
  if (probability < NOUL_NO) return 'weak'
  if (probability < NOUL_YES) return 'check'
  return 'supported'
}

export const supportView = (support: ClaimSupport | undefined) =>
  support ? { ...support, level: supportLevel(support.probability) } : null

/** 판정한 주장 수와 약함·확인 필요 수. 판정한 주장이 없으면 null(근거 확인률과 별개의 추가 수) */
export function supportSummary(
  supports: readonly (ClaimSupport | undefined)[],
): { judged: number; weak: number; check: number } | null {
  const levels = supports.flatMap((s) => (s ? [supportLevel(s.probability)] : []))
  if (levels.length === 0) return null
  return {
    judged: levels.length,
    weak: levels.filter((l) => l === 'weak').length,
    check: levels.filter((l) => l === 'check').length,
  }
}

/** 판정 한 번에 싣는 쌍 수·근거 발췌 길이(질문당 문맥 한도 32k 토큰 안) */
const MAX_PAIRS = 40
const EXCERPT_MAX = 700
const CLAIM_MAX = 500

const LEVEL_LABEL: Record<string, string> = {
  standard: '표준',
  allowed: '허용',
  assess: '검토 중',
  sunset: '퇴출 예정(단계적 폐기)',
  prohibited: '사용 금지',
}

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}…` : text)

/** 인용이 가리키는 산출물·항목의 짧은 발췌. 항목 인용이면 그 항목만 */
export function evidenceExcerpt(digest: ArtifactDigest, ref: string): string {
  const head = `${ref} — ${digest.title}`
  const parsed = parseItemCitation(ref)
  const content = (digest.content ?? {}) as Record<string, unknown>
  if (parsed?.item) {
    const { kind, no } = parsed.item
    if (digest.type === 'BSL') {
      const items = (content['items'] ?? []) as {
        citation: string
        technology: string
        level: string
        versions?: string
        sunsetOn?: string
      }[]
      const item = items.find((i) => {
        const c = parseItemCitation(i.citation)
        return c?.code === parsed.code && c.item?.no === no
      })
      if (item)
        return clip(
          `${head}\n기술: ${item.technology}\n채택 수준: ${LEVEL_LABEL[item.level] ?? item.level}${item.versions ? `\n버전: ${item.versions}` : ''}${item.sunsetOn ? `\n퇴출 기한: ${item.sunsetOn}` : ''}`,
          EXCERPT_MAX,
        )
    } else {
      const key = `${kind}-${no}`
      const pools = ['checklist', 'findings', 'items'].flatMap((k) =>
        Array.isArray(content[k]) ? (content[k] as { key?: string }[]) : [],
      )
      const item = pools.find((i) => i.key === key)
      if (item) return clip(`${head}\n${JSON.stringify(item)}`, EXCERPT_MAX)
    }
  }
  const { summary, ...rest } = content
  return clip(
    `${head}\n${typeof summary === 'string' ? `${summary}\n` : ''}${JSON.stringify(rest)}`,
    EXCERPT_MAX,
  )
}

interface Pair {
  id: string
  claim: string
  ref: string
}

/**
 * 011 US1 인용 뒷받침(FR-001~FR-003): 007 검증을 통과한 주장–인용 쌍마다 "근거가 주장을 그대로 뒷받침하는가"를
 * 한 번의 판정 요청으로 묻는다. 007 판정(verified/removed)은 바꾸지 않고 확률만 덧붙인다.
 */
@Injectable()
export class ClaimSupportJudge {
  constructor(
    @Inject(JudgeGate) private readonly gate: JudgeGate,
    @Inject(ArtifactDigests) private readonly digests: ArtifactDigests,
    @Inject(DivisionDirectory) private readonly divisions: DivisionDirectory,
  ) {}

  /** 권고 판정 결과를 돌려준다(적용은 apply로 — 배치 호출과 나란히 돌리기 위해 분리) */
  async forAdvice(
    actor: Subject,
    advice: StoredAdvice,
    target: { requestId: string; divisionId: string | null },
  ): Promise<SupportResult | null> {
    const pairs: Pair[] = []
    for (const claim of allClaims(advice))
      for (const c of claim.citations)
        if (c.verdict !== 'removed') pairs.push({ id: '', claim: claim.statement, ref: c.ref })
    return this.judge(actor, pairs, {
      divisionIds: target.divisionId ? [target.divisionId] : [],
      target: { type: 'ai_request', id: target.requestId },
    })
  }

  async forChat(actor: Subject, answer: StoredChatAnswer, turnId: string): Promise<SupportResult | null> {
    const pairs: Pair[] = []
    for (const block of answer.blocks)
      if (block.kind !== 'code' && block.kind !== 'heading')
        for (const c of block.citations)
          if (c.verdict !== 'removed') pairs.push({ id: '', claim: block.text, ref: c.ref })
    return this.judge(actor, pairs, { divisionIds: [], target: { type: 'ai_chat_turn', id: turnId } })
  }

  applyToAdvice(advice: StoredAdvice, result: SupportResult): void {
    for (const claim of allClaims(advice))
      apply(claim.statement, claim.citations, result, (s) => (claim.support = s))
  }

  applyToChat(answer: StoredChatAnswer, result: SupportResult): void {
    for (const block of answer.blocks) apply(block.text, block.citations, result, (s) => (block.support = s))
  }

  private async judge(
    actor: Subject,
    raw: Pair[],
    options: { divisionIds: string[]; target: { type: string; id: string } },
  ): Promise<SupportResult | null> {
    const pairs = uniquePairs(raw)
    if (pairs.length === 0) return null
    const { evidence, divisionCodes } = await this.evidence(actor, pairs)
    const ids = Object.keys(evidence)
    if (ids.length === 0) return null
    const resolved = await Promise.all(divisionCodes.map((c) => this.divisions.idOf(c)))
    const result = await withDeadline(
      this.gate.run(actor, 'claims', {
        purpose: 'claim_support',
        state: { pairs: evidence },
        questions: Object.fromEntries(ids.map((id) => [id, supportQuestion(id)])),
        divisionIds: [...options.divisionIds, ...resolved.filter((x): x is string => x !== null)],
        target: options.target,
      }),
      SUPPORT_DEADLINE_MS,
      () => null,
    )
    if (!result) return null
    const byPair = new Map<string, number>()
    for (const pair of pairs) {
      const answer = result.answers[pair.id]
      if (answer?.type === 'noul') byPair.set(pairKey(pair.claim, pair.ref), answer.noul)
    }
    return { model: result.model, byPair, latencyMs: result.latencyMs }
  }

  /** 인용마다 근거 발췌. 볼 수 없는 인용은 뺀다. 발췌한 산출물의 부문은 전송 통제에 쓴다 */
  private async evidence(actor: Subject, pairs: readonly Pair[]) {
    const load = cachedDigests(this.digests, actor)
    const evidence: Record<string, { claim: string; evidence: string }> = {}
    const divisionCodes = new Set<string>()
    for (const pair of pairs) {
      const parsed = parseItemCitation(pair.ref)
      const digest = parsed ? await load(formatCitation(parsed.code, parsed.versionNo)) : null
      if (!digest) continue
      for (const d of digest.divisions) divisionCodes.add(d)
      evidence[pair.id] = { claim: clip(pair.claim, CLAIM_MAX), evidence: evidenceExcerpt(digest, pair.ref) }
    }
    return { evidence, divisionCodes: [...divisionCodes] }
  }
}

const pairKey = (claim: string, ref: string) => `${claim}\u0000${ref}`

/** 같은 주장–인용은 한 번만, 판정 한 번에 MAX_PAIRS까지. id는 p1, p2, … */
function uniquePairs(raw: readonly Pair[]): Pair[] {
  const unique = new Map<string, Pair>()
  for (const p of raw) {
    const key = pairKey(p.claim, p.ref)
    if (!unique.has(key) && unique.size < MAX_PAIRS) unique.set(key, { ...p, id: `p${unique.size + 1}` })
  }
  return [...unique.values()]
}

const supportQuestion = (id: string): JudgeQuestion => ({
  type: 'noul',
  instructions: `pairs.${id} 만 본다. 그 근거(evidence)가 주장(claim)을 그대로 뒷받침하는가? 근거가 주장과 반대이거나(예: 근거는 금지·지양인데 주장은 허용) 주장과 관계없으면 아니다.`,
})

export interface SupportResult {
  model: string
  /** `주장\0인용` → 뒷받침 확률 */
  byPair: Map<string, number>
  latencyMs: number
}

/** 주장 하나에 확률을 붙인다: 인용마다 확률, 주장은 가장 잘 뒷받침하는 인용의 확률 */
function apply(
  claimText: string,
  citations: { ref: string; verdict: string; support?: number }[],
  result: SupportResult,
  set: (support: { probability: number; model: string }) => void,
): void {
  let best: number | null = null
  for (const c of citations) {
    if (c.verdict === 'removed') continue
    const p = result.byPair.get(pairKey(claimText, c.ref))
    if (p === undefined) continue
    c.support = round3(p)
    best = best === null ? p : Math.max(best, p)
  }
  if (best !== null) set({ probability: round3(best), model: result.model })
}
