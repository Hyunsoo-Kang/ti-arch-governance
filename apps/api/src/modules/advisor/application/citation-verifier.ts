import { Inject, Injectable } from '@nestjs/common'
import type { Subject } from '../../../shared/authz/index.js'
import { formatCitation, parseItemCitation } from '../../artifacts/index.js'
import { allClaims, type StoredAdvice, type StoredCitation } from '../domain/advice.js'
import { type ArtifactDigest, ArtifactDigests } from './artifact-digest.js'

export interface VerifyContext {
  actor: Subject
  /** 이번 요청에서 도구가 돌려준 `CODE@vN`(R5 2단계) */
  seen: ReadonlySet<string>
  attachments: readonly { id: string; pageCount: number | null }[]
}

const itemKey = (item: { kind: string; no: number }) =>
  item.kind === '#' ? `#${item.no}` : `${item.kind}-${item.no}`

/**
 * 인용 검증(research R5, FR-006~FR-008). 지어낸 인용·권한 밖 인용·조회하지 않은 인용·없는 항목을 시스템이 결정적으로 거른다.
 * 결과는 저장 모양을 제자리에서 고친다.
 */
@Injectable()
export class CitationVerifier {
  constructor(@Inject(ArtifactDigests) private readonly digests: ArtifactDigests) {}

  async verify(advice: StoredAdvice, ctx: VerifyContext): Promise<StoredAdvice> {
    const cache = new Map<string, Promise<ArtifactDigest | null>>()
    const load = (base: string) => {
      let found = cache.get(base)
      if (!found) {
        found = this.digests.digest(ctx.actor, base)
        cache.set(base, found)
      }
      return found
    }
    const pages = new Map(ctx.attachments.map((a) => [a.id, a.pageCount]))
    for (const claim of allClaims(advice)) {
      for (const citation of claim.citations)
        Object.assign(citation, await this.judge(citation.ref, ctx, load))
      const firstVerified = claim.citations.find((c) => c.verdict !== 'removed')
      claim.grounded = firstVerified !== undefined
      if (firstVerified) {
        const parsed = parseItemCitation(firstVerified.ref)
        const digest = parsed ? await load(formatCitation(parsed.code, parsed.versionNo)) : null
        if (digest)
          claim.scope = {
            divisionCode: digest.divisions[0] ?? 'COMMON',
            projectCode: digest.project?.code ?? null,
          }
      }
      claim.sourceRefs = claim.sourceRefs.filter((r) => {
        if (!pages.has(r.attachmentId)) return false
        const count = pages.get(r.attachmentId)
        return count === null || count === undefined || r.page <= count
      })
    }
    return advice
  }

  /** 인용 하나 판정. 권한 없음과 없음은 같은 사유로 묶는다(존재 여부 비노출, US2-2) */
  async judge(
    ref: string,
    ctx: Pick<VerifyContext, 'seen'>,
    load: (base: string) => Promise<ArtifactDigest | null>,
  ): Promise<StoredCitation> {
    const parsed = parseItemCitation(ref)
    if (!parsed) return { ref, verdict: 'removed', removedReason: 'malformed' }
    const base = formatCitation(parsed.code, parsed.versionNo)
    if (!ctx.seen.has(base)) return { ref, verdict: 'removed', removedReason: 'not_retrieved' }
    const digest = await load(base)
    if (!digest) return { ref, verdict: 'removed', removedReason: 'not_found_or_forbidden' }
    if (parsed.item && !digest.itemKeys.includes(itemKey(parsed.item)))
      return { ref, verdict: 'removed', removedReason: 'invalid_item' }
    if (!digest.current)
      return {
        ref,
        verdict: 'superseded',
        title: digest.title,
        ...(digest.currentVersionNo ? { currentVersionNo: digest.currentVersionNo } : {}),
      }
    return { ref, verdict: 'verified', title: digest.title }
  }
}
