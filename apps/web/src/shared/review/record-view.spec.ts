import { describe, expect, it } from 'vitest'
import { requestedVersionNo, scopeLabelOf } from './record-view'

describe('requestedVersionNo', () => {
  const versions = [{ versionNo: 1 }, { versionNo: 2 }]
  it('있는 버전 번호만 받는다', () => {
    expect(requestedVersionNo('2', versions)).toBe(2)
    expect(requestedVersionNo('3', versions)).toBeNull()
    expect(requestedVersionNo('1.5', versions)).toBeNull()
    expect(requestedVersionNo(undefined, versions)).toBeNull()
  })
})

describe('scopeLabelOf', () => {
  it('공통이면 공통 문구, 부문이면 이름을 잇는다', () => {
    expect(scopeLabelOf({ kind: 'common' }, {}, '공통')).toBe('공통')
    expect(scopeLabelOf({ kind: 'divisions', codes: ['FIN', 'XX'] }, { FIN: '금융' }, '공통')).toBe(
      '금융 · XX',
    )
  })
})
