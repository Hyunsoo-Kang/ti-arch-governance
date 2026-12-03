import { describe, expect, it } from 'vitest'
import { unionDivisions } from './document-scope.js'

describe('unionDivisions', () => {
  it('부문 범위들의 합집합을 낸다', () => {
    expect(
      unionDivisions([
        { kind: 'divisions', codes: ['FIN'] },
        { kind: 'divisions', codes: ['AIR', 'FIN'] },
      ]),
    ).toEqual(['FIN', 'AIR'])
  })

  it('전사 공통이 섞이거나 범위가 없으면 전사 공통만 남긴다', () => {
    expect(unionDivisions([{ kind: 'common' }, { kind: 'divisions', codes: ['FIN'] }])).toEqual(['COMMON'])
    expect(unionDivisions([])).toEqual(['COMMON'])
  })
})
