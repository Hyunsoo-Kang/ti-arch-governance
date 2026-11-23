import { describe, expect, it } from 'vitest'
import { DomainError } from '../../../shared/errors/domain-error.js'
import { checkSystemAliases, checkSystemMerge, checkSystemName, normalizeSystemName } from './system.js'

describe('시스템 (data-model System)', () => {
  it('이름은 공백을 정리하고 대소문자·공백·하이픈·점을 무시한 값으로 같은 시스템을 판정한다', () => {
    expect(checkSystemName('  차세대   계정계 ')).toEqual({
      name: '차세대 계정계',
      normalized: '차세대계정계',
    })
    expect(normalizeSystemName('E-Banking.V2')).toBe(normalizeSystemName('ebanking v2'))
  })

  it('이름 길이 1~80자를 지킨다', () => {
    expect(() => checkSystemName('')).toThrow(DomainError)
    expect(() => checkSystemName('가'.repeat(81))).toThrow(DomainError)
    expect(checkSystemName('가'.repeat(80)).name).toHaveLength(80)
  })

  it('별칭은 이름·서로 겹치는 것을 하나만 남긴다', () => {
    expect(checkSystemAliases(['NGB', 'ngb', '차세대 계정계'], '차세대계정계').aliases).toEqual(['NGB'])
  })

  it('자기 자신·이미 병합된 시스템은 병합할 수 없다', () => {
    expect(() => checkSystemMerge({ id: 'a', mergedIntoId: null }, { id: 'a', mergedIntoId: null })).toThrow()
    expect(() => checkSystemMerge({ id: 'a', mergedIntoId: 'c' }, { id: 'b', mergedIntoId: null })).toThrow()
    expect(() =>
      checkSystemMerge({ id: 'a', mergedIntoId: null }, { id: 'b', mergedIntoId: null }),
    ).not.toThrow()
  })
})
