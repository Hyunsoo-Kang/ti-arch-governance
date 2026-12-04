import { describe, expect, it } from 'vitest'
import { readList, readTagged, StoredShapeError } from './stored.js'

describe('readTagged', () => {
  it('태그가 맞으면 그대로 돌려준다', () => {
    const body = { schema: 'advice@1', summary: 's' }
    expect(readTagged<{ schema: 'advice@1'; summary: string }>(body, 'advice@1')).toBe(body)
  })

  it('태그가 다르거나 없으면 실패한다', () => {
    expect(() => readTagged({ schema: 'advice@2' }, 'advice@1')).toThrow(StoredShapeError)
    expect(() => readTagged(null, 'advice@1')).toThrow(StoredShapeError)
  })
})

describe('readList', () => {
  it('없으면 빈 배열, 배열이 아니면 실패', () => {
    expect(readList(null, 'x')).toEqual([])
    expect(readList([1], 'x')).toEqual([1])
    expect(() => readList({}, 'x')).toThrow(StoredShapeError)
  })
})
