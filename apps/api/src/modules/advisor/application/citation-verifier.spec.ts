import { describe, expect, it } from 'vitest'
import type { ArtifactDigest } from './artifact-digest.js'
import { CitationVerifier } from './citation-verifier.js'

const digest = (over: Partial<ArtifactDigest>): ArtifactDigest => ({
  citation: 'BSL-TA-0003@v2',
  type: 'BSL',
  title: '금융 OS 기준선',
  divisions: ['FIN'],
  project: null,
  current: true,
  currentVersionNo: 2,
  itemKeys: ['#1', '#7'],
  level: 'full',
  content: {},
  ...over,
})

describe('인용 판정 (007 R5, data-model AiAdvice.citation_*)', () => {
  const verifier = new CitationVerifier({ digest: () => Promise.resolve(null) } as never)
  const seen = new Set(['BSL-TA-0003@v2', 'ADR-0001@v1', 'ADR-0002@v1'])
  const load = (base: string) =>
    Promise.resolve(
      base === 'BSL-TA-0003@v2'
        ? digest({})
        : base === 'ADR-0001@v1'
          ? digest({ type: 'ADR', itemKeys: [], current: false, currentVersionNo: 3 })
          : null,
    )
  const judge = (ref: string) => verifier.judge(ref, { seen }, load)

  it('확인됨·대체됨', async () => {
    expect(await judge('BSL-TA-0003@v2 #7')).toMatchObject({ verdict: 'verified', title: '금융 OS 기준선' })
    expect(await judge('ADR-0001@v1')).toMatchObject({ verdict: 'superseded', currentVersionNo: 3 })
  })

  it('형식·미조회·없음/권한 없음·없는 항목은 빠진다', async () => {
    expect(await judge('아무 말')).toMatchObject({ verdict: 'removed', removedReason: 'malformed' })
    expect(await judge('BSL-TA-0004@v1 #1')).toMatchObject({
      verdict: 'removed',
      removedReason: 'not_retrieved',
    })
    expect(await judge('ADR-0002@v1')).toMatchObject({
      verdict: 'removed',
      removedReason: 'not_found_or_forbidden',
    })
    expect(await judge('BSL-TA-0003@v2 #99')).toMatchObject({
      verdict: 'removed',
      removedReason: 'invalid_item',
    })
  })
})
