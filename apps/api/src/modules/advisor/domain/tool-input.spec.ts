import { describe, expect, it } from 'vitest'
import { toolInputOf } from './tool-input.js'

describe('toolInputOf', () => {
  it('문자열만 다듬어 읽고 모양이 틀린 값은 버린다', () => {
    expect(toolInputOf({ query: '  Kafka ', divisionCode: 3, names: ['Oracle', 7, ' '] })).toEqual({
      query: 'Kafka',
      citation: null,
      divisionCode: null,
      projectCode: null,
      system: null,
      names: ['Oracle'],
    })
  })

  it('객체가 아니면 빈 입력', () => {
    expect(toolInputOf('oops').names).toEqual([])
    expect(toolInputOf(null).query).toBeNull()
  })

  it('시스템은 이름이 없으면 id', () => {
    expect(toolInputOf({ systemId: 'abc' }).system).toBe('abc')
  })
})
