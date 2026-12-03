import { describe, expect, it } from 'vitest'
import { pickVersions } from './compare-versions'

describe('pickVersions', () => {
  it('지정이 없으면 최신과 그 직전을 비교한다', () => {
    expect(pickVersions([1, 2, 3], {})).toEqual({ a: 2, b: 3 })
  })

  it('목록에 없는 번호는 기본값으로 돌린다', () => {
    expect(pickVersions([1, 2, 3], { a: '9', b: '2' })).toEqual({ a: 1, b: 2 })
  })

  it('버전이 하나면 같은 버전끼리', () => {
    expect(pickVersions([1], {})).toEqual({ a: 1, b: 1 })
  })
})
