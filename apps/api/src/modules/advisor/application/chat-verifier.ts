import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import type { ClaimSupport, StoredCitation } from '../domain/advice.js'
import { groundExempt, parseChatAnswer, stripTokens } from '../domain/chat-blocks.js'
import { type ArtifactDigest, ArtifactDigests } from './artifact-digest.js'
import { CitationVerifier } from './citation-verifier.js'

export interface TechnologyFact {
  name: string
  verdict: string
  item: string | null
  successors?: string[]
}

export interface StoredChatBlock {
  key: string
  kind: 'heading' | 'paragraph' | 'list_item' | 'quote' | 'code'
  depth: number
  ordered: boolean
  text: string
  citations: StoredCitation[]
  opinion: boolean
  grounded: boolean
  technologyVerdicts: { name: string; verdict: string; item: string | null }[]
  support?: ClaimSupport
}

/** 008 data-model `chat@1` */
export interface StoredChatAnswer {
  schema: 'chat@1'
  blocks: StoredChatBlock[]
  stats: { total: number; verified: number; removed: number }
}

const RETIRED = new Set(['forbidden', 'sunset_overdue', 'sunset'])

/**
 * 채팅 답 검증(008 research R2·R3, FR-005·FR-006). 블록마다 007 인용 판정을 그대로 쓰고,
 * 이번 질문의 기준선 판정 중 금지·퇴출 기술이 언급된 블록에 판정을 붙인다.
 */
@Injectable()
export class ChatVerifier {
  constructor(
    @Inject(CitationVerifier) private readonly citations: CitationVerifier,
    @Inject(ArtifactDigests) private readonly digests: ArtifactDigests,
  ) {}

  async verify(
    text: string,
    ctx: { actor: Subject; seen: ReadonlySet<string>; facts: readonly TechnologyFact[] },
  ): Promise<{ answer: StoredChatAnswer; text: string }> {
    const cache = new Map<string, Promise<ArtifactDigest | null>>()
    const load = (base: string) => {
      let found = cache.get(base)
      if (!found) {
        found = this.digests.digest(ctx.actor, base)
        cache.set(base, found)
      }
      return found
    }
    const retired = ctx.facts.filter((f) => RETIRED.has(f.verdict))
    const kept = new Set<string>()
    const blocks: StoredChatBlock[] = []
    for (const parsed of parseChatAnswer(text)) {
      const citations: StoredCitation[] = []
      for (const ref of parsed.refs) {
        const judged = await this.citations.judge(ref, { seen: ctx.seen }, load)
        citations.push(judged)
        if (judged.verdict !== 'removed') kept.add(ref)
      }
      const lower = parsed.text.toLowerCase()
      blocks.push({
        key: parsed.key,
        kind: parsed.kind,
        depth: parsed.depth,
        ordered: parsed.ordered,
        text: parsed.text,
        citations,
        opinion: parsed.opinion,
        grounded: groundExempt(parsed) || citations.some((c) => c.verdict !== 'removed'),
        technologyVerdicts:
          parsed.kind === 'code'
            ? []
            : retired
                .filter((f) => lower.includes(f.name.toLowerCase()))
                .map((f) => ({ name: f.name, verdict: f.verdict, item: f.item })),
      })
    }
    const all = blocks.flatMap((b) => b.citations)
    const removed = all.filter((c) => c.verdict === 'removed').length
    return {
      answer: {
        schema: 'chat@1',
        blocks,
        stats: { total: all.length, verified: all.length - removed, removed },
      },
      text: stripTokens(text, (ref) => kept.has(ref)),
    }
  }
}
