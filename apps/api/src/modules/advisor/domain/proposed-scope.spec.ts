import { describe, expect, it } from 'vitest'
import { StoredShapeError } from '../../../shared/json/stored.js'
import { readProposedScope } from './proposed-scope.js'

const judgment = {
  model: 'judge-1',
  division: { code: 'TIRE', confidence: 0.9 },
  project: { choice: 'none', confidence: 0.8 },
  areas: { AA: 0.7, TA: 0.2, DA: 0.1 },
  confidence: 0.8,
  agrees: true,
  autoConfirmed: false,
}

describe('readProposedScope', () => {
  it('비어 있으면 null', () => {
    expect(readProposedScope(null)).toBeNull()
    expect(readProposedScope(undefined)).toBeNull()
  })

  it('판정이 있든 없든 저장된 제안을 그대로 읽는다', () => {
    const plain = { divisionCode: 'TIRE', projectCode: null, newProjectName: '신규', reason: '이유' }
    expect(readProposedScope(plain)).toEqual(plain)
    expect(readProposedScope({ ...plain, judgment })).toEqual({ ...plain, judgment })
  })

  it('모양이 다르면 엉뚱한 범위를 보여 주지 않고 실패한다', () => {
    expect(() => readProposedScope({ divisionCode: 'TIRE' })).toThrow(StoredShapeError)
    expect(() => readProposedScope('TIRE')).toThrow(StoredShapeError)
  })
})
