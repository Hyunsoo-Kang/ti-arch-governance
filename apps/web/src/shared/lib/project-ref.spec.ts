import { describe, expect, it } from 'vitest'
import { codeOfProjectRef, divisionOfProjectRef, parseProjectRef, projectRefOf } from './project-ref'

describe('project-ref', () => {
  it('부문과 코드로 참조를 만들고 다시 나눈다', () => {
    const ref = projectRefOf({ division: 'FIN', code: 'NGB-2' })
    expect(ref).toBe('FIN/NGB-2')
    expect(divisionOfProjectRef(ref)).toBe('FIN')
    expect(codeOfProjectRef(ref)).toBe('NGB-2')
  })

  it('모양이 다른 값은 받지 않는다', () => {
    expect(parseProjectRef('FIN/NGB')).toBe('FIN/NGB')
    expect(parseProjectRef('fin/ngb')).toBeNull()
    expect(parseProjectRef('FIN')).toBeNull()
    expect(parseProjectRef(['FIN/NGB'])).toBeNull()
    expect(divisionOfProjectRef(null)).toBeNull()
    expect(divisionOfProjectRef('FIN')).toBeNull()
  })
})
