import { describe, expect, it } from 'vitest'
import { classifyToken, tokenOfHref, withTokenLinks } from './proposal-tokens'

describe('제안 본문 토큰 (054)', () => {
  it('인용·RFP 쪽·가정을 가르고 칩 이름을 짓는다', () => {
    expect(classifyToken('BSL-TA-0001@v1 #24')).toEqual({
      kind: 'citation',
      ref: 'BSL-TA-0001@v1 #24',
      label: 'BSL-TA-0001 #24',
    })
    expect(classifyToken('RFP p.12')).toMatchObject({ kind: 'rfp', page: 12 })
    expect(classifyToken('가정 A-3')).toMatchObject({ kind: 'assumption', key: 'A-3' })
    // 055 고객 답
    expect(classifyToken('확인 Q-2')).toEqual({ kind: 'answer', key: 'Q-2', label: 'Q-2 ✓' })
  })

  it('토큰을 링크로 바꾸고 주소에서 되읽는다. 코드 블록 안은 그대로', () => {
    const md = withTokenLinks('컨테이너로 간다⟦ADR-0002@v1⟧\n\n```mermaid\nA-->B ⟦x⟧\n```')
    expect(md).toContain('[ADR-0002](#tok=ADR-0002%40v1)')
    expect(md).toContain('A-->B ⟦x⟧')
    expect(tokenOfHref('#tok=ADR-0002%40v1')).toMatchObject({ kind: 'citation', ref: 'ADR-0002@v1' })
    expect(tokenOfHref('https://example.com')).toBeNull()
  })
})
