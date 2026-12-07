import { describe, expect, it } from 'vitest'
import { DomainError } from '../../../shared/errors/domain-error.js'
import {
  checkRange,
  checkVersion,
  containsVersion,
  maxKey,
  minKey,
  overlaps,
  rangeLabel,
} from './version-range.js'

const codeOf = (fn: () => unknown) => {
  try {
    fn()
    return null
  } catch (error) {
    return error instanceof DomainError ? error.code : String(error)
  }
}

describe('버전 범위 (data-model Item.minVersion·Item.maxVersion, B5)', () => {
  it('숫자와 점 최대 4단계만 받고 와일드카드는 접는다', () => {
    expect(checkVersion('v', ' 17 ')).toBe('17')
    expect(checkVersion('v', '3.x')).toBe('3')
    expect(checkVersion('v', '3.2.*')).toBe('3.2')
    expect(checkVersion('v', '')).toBeNull()
    expect(codeOf(() => checkVersion('v', 'LTS'))).toBe('validation')
    expect(codeOf(() => checkVersion('v', '1.2.3.4.5'))).toBe('validation')
  })

  it('최소는 0, 최대는 그 단계 전체로 키를 만든다 (BaselineItem.minKey·maxKey)', () => {
    expect(minKey('17')).toEqual([17, 0, 0, 0])
    expect(maxKey('3')).toEqual([3, 1_000_000, 1_000_000, 1_000_000])
    expect(minKey(null)).toBeNull()
  })

  it('최소가 최대보다 크면 거부한다', () => {
    expect(codeOf(() => checkRange({ min: '18', max: '17' }))).toBe('validation')
    expect(checkRange({ min: '3.2', max: '3' })).toEqual({ min: '3.2', max: '3' })
  })

  it('구간이 겹치는지 판정한다', () => {
    expect(overlaps({ min: '17', max: null }, { min: null, max: '8' })).toBe(false)
    expect(overlaps({ min: '17', max: null }, { min: '21', max: null })).toBe(true)
    expect(overlaps({ min: null, max: null }, { min: '1', max: '1' })).toBe(true)
    expect(overlaps({ min: '3', max: '3' }, { min: '3.9', max: null })).toBe(true)
    expect(overlaps({ min: null, max: '3' }, { min: '4', max: null })).toBe(false)
  })

  it('화면 표시 문자열을 만든다', () => {
    expect(rangeLabel({ min: '17', max: null })).toBe('17 이상')
    expect(rangeLabel({ min: null, max: '8' })).toBe('8 이하')
    expect(rangeLabel({ min: '3.2', max: '3.9' })).toBe('3.2 ~ 3.9')
    expect(rangeLabel({ min: null, max: null })).toBe('모든 버전')
  })

  it('설치 버전이 범위 안인지 앞쪽 숫자 4단계로 본다(045)', () => {
    expect(containsVersion({ min: null, max: '12' }, '11.2.0.4')).toBe(true)
    expect(containsVersion({ min: null, max: '12' }, '12.2.0.1')).toBe(true)
    expect(containsVersion({ min: null, max: '12' }, '19.21')).toBe(false)
    expect(containsVersion({ min: '19', max: null }, '19.21')).toBe(true)
    expect(containsVersion({ min: '18', max: '18' }, '18.14')).toBe(true)
    expect(containsVersion({ min: '18', max: '18' }, '19.3')).toBe(false)
    expect(containsVersion({ min: '17', max: null }, '17.0.9+9')).toBe(true)
    expect(containsVersion({ min: null, max: null }, 'latest')).toBe(false)
  })
})
