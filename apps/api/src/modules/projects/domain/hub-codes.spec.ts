import { describe, expect, it } from 'vitest'
import { techRank } from './hub-codes.js'

describe('techRank', () => {
  it('금지가 먼저, 표준이 나중, 기준 없음은 맨 뒤', () => {
    const levels = ['standard', null, 'prohibited', 'assess', 'sunset', 'allowed', 'unknown']
    expect([...levels].sort((a, b) => techRank(a) - techRank(b))).toEqual([
      'prohibited',
      'sunset',
      'assess',
      'allowed',
      'standard',
      null,
      'unknown',
    ])
  })
})
