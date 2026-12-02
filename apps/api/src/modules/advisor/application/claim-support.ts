import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { formatCitation, parseItemCitation } from '../../artifacts/index.js'
import { allClaims, type ClaimSupport, type StoredAdvice } from '../domain/advice.js'
import { AdvisorStore } from '../infrastructure/advisor.store.js'
import { type ArtifactDigest, ArtifactDigests } from './artifact-digest.js'
import type { StoredChatAnswer } from './chat-verifier.js'
import { JudgeGate } from './judge-gate.js'
import { NOUL_NO, NOUL_YES, type JudgeQuestion } from './judge.js'

export type SupportLevel = 'supported' | 'check' | 'weak'

/** 문서 권장 경계: 0.3 미만 근거 약함, 0.7 미만 확인 필요 */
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
/** 판정이 늦어도 권고·채팅 완료를 붙잡지 않는다(SC-002) */
export const SUPPORT_DEADLINE_MS = 6_000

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
    @Inject(AdvisorStore) private readonly store: AdvisorStore,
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
    const unique = new Map<string, Pair>()
    for (const p of raw) {
      const id = `${p.claim}\u0000${p.ref}`
      if (!unique.has(id) && unique.size < MAX_PAIRS) unique.set(id, { ...p, id: `p${unique.size + 1}` })
    }
    if (unique.size === 0) return null
    const cache = new Map<string, Promise<ArtifactDigest | null>>()
    const load = (base: string) => {
      let found = cache.get(base)
      if (!found) {
        found = this.digests.digest(actor, base)
        cache.set(base, found)
      }
      return found
    }
    const evidence: Record<string, { claim: string; evidence: string }> = {}
    const divisionCodes = new Set<string>()
    for (const pair of unique.values()) {
      const parsed = parseItemCitation(pair.ref)
      const digest = parsed ? await load(formatCitation(parsed.code, parsed.versionNo)) : null
      if (!digest) continue
      for (const d of digest.divisions) divisionCodes.add(d)
      evidence[pair.id] = { claim: clip(pair.claim, CLAIM_MAX), evidence: evidenceExcerpt(digest, pair.ref) }
    }
    const ids = Object.keys(evidence)
    if (ids.length === 0) return null
    const questions: Record<string, JudgeQuestion> = Object.fromEntries(
      ids.map((id) => [
        id,
        {
          type: 'noul',
          instructions: `pairs.${id} 만 본다. 그 근거(evidence)가 주장(claim)을 그대로 뒷받침하는가? 근거가 주장과 반대이거나(예: 근거는 금지·지양인데 주장은 허용) 주장과 관계없으면 아니다.`,
        },
      ]),
    )
    const divisionIds = [
      ...options.divisionIds,
      ...(await Promise.all([...divisionCodes].map((c) => this.store.divisionId(c)))).filter(
        (x): x is string => x !== null,
      ),
    ]
    let timer: NodeJS.Timeout | undefined
    const deadline = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), SUPPORT_DEADLINE_MS)
    })
    const result = await Promise.race([
      this.gate.run(actor, 'claims', {
        purpose: 'claim_support',
        state: { pairs: evidence },
        questions,
        divisionIds,
        target: options.target,
      }),
      deadline,
    ]).finally(() => clearTimeout(timer))
    if (!result) return null
    const byPair = new Map<string, number>()
    for (const pair of unique.values()) {
      const answer = result.answers[pair.id]
      if (answer?.type === 'noul') byPair.set(`${pair.claim}\u0000${pair.ref}`, answer.noul)
    }
    return { model: result.model, byPair, latencyMs: result.latencyMs }
  }
}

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
    const p = result.byPair.get(`${claimText}\u0000${c.ref}`)
    if (p === undefined) continue
    c.support = round(p)
    best = best === null ? p : Math.max(best, p)
  }
  if (best !== null) set({ probability: round(best), model: result.model })
}

const round = (p: number) => Math.round(p * 1000) / 1000
