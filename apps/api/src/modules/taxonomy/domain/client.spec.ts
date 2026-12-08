import { describe, expect, it } from 'vitest'
import { checkClientAliases, checkClientName } from './client.js'

describe('고객사 이름·별칭 (053)', () => {
  it('공백을 정리하고 길이를 검사한다', () => {
    expect(checkClientName('  삼성   생명 ')).toBe('삼성 생명')
    expect(() => checkClientName('   ')).toThrow()
    expect(() => checkClientName('가'.repeat(81))).toThrow()
  })

  it('이름과 같거나 겹치는 별칭은 버린다', () => {
    expect(checkClientAliases(['SLI', ' sli ', '삼성생명', ''], '삼성생명')).toEqual(['SLI'])
    expect(() =>
      checkClientAliases(
        Array.from({ length: 11 }, (_, i) => `a${i}`),
        'x',
      ),
    ).toThrow()
  })
})
