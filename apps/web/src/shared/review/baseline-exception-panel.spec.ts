import { describe, expect, it } from 'vitest'
import { requirementsOf } from './baseline-exception-panel'

describe('requirementsOf', () => {
  it('같은 기준선의 어긋남은 요건 하나로 묶고, 키는 서버가 준 값을 그대로 쓴다', () => {
    const conflict = (citation: string, key: string) => ({
      citation,
      technology: 'Oracle',
      requirement: 'TA · 물류 아키텍트',
      requirementKey: key,
    })
    expect(
      requirementsOf([
        conflict('BSL-TA-0002@v1 #3', 'BSL-TA-0002'),
        conflict('BSL-TA-0002@v1 #5', 'BSL-TA-0002'),
        conflict('BSL-TA-0001@v2 #1', 'BSL-TA-0001'),
      ]),
    ).toEqual([
      { key: 'BSL-TA-0002', requirement: 'TA · 물류 아키텍트' },
      { key: 'BSL-TA-0001', requirement: 'TA · 물류 아키텍트' },
    ])
  })
})
