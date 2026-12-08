import { describe, expect, it } from 'vitest'
import { parseAliases } from './aliases'

describe('parseAliases', () => {
  it('쉼표로 나누고 공백·빈 항목을 버린다', () => {
    expect(parseAliases(' k8s, kube ,, ')).toEqual(['k8s', 'kube'])
  })

  it('빈 입력은 빈 목록', () => {
    expect(parseAliases('')).toEqual([])
  })
})
