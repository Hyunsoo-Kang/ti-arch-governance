import { describe, expect, it } from 'vitest'
import { SSE_PING, sseFrame } from './chat-sse.js'

describe('SSE 프레임 (ADR-0025)', () => {
  it('이벤트 이름은 type, data는 한 줄 JSON이다', () => {
    const frame = sseFrame({ type: 'delta', text: '첫 줄\n둘째 줄 ⟦ADR-0004@v2⟧' } as { type: string })
    expect(frame).toBe('event: delta\ndata: {"type":"delta","text":"첫 줄\\n둘째 줄 ⟦ADR-0004@v2⟧"}\n\n')
    expect(frame.split('\n\n')).toHaveLength(2)
  })
  it('ping은 주석 줄이다', () => {
    expect(SSE_PING.startsWith(':')).toBe(true)
  })
})
