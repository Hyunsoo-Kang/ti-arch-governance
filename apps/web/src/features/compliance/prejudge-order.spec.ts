import { describe, expect, it } from 'vitest'
import { orderBySuggestion } from './prejudge-order'

const items = ['K-1', 'K-2', 'K-3', 'K-4'].map((key) => ({ key }))
const suggestions = new Map([
  ['K-1', { confidence: 0.9 }],
  ['K-2', { confidence: 0.4 }],
  ['K-4', { confidence: 0.4 }],
])

describe('사전 판정 정렬 (011 US4)', () => {
  it('신뢰도 낮은 것부터, 같으면 원래 순서, 제안 없는 항목은 뒤로', () => {
    expect(orderBySuggestion(items, suggestions, 'lowFirst').map((i) => i.key)).toEqual([
      'K-2',
      'K-4',
      'K-1',
      'K-3',
    ])
  })

  it('항목 순서이거나 제안이 없으면 그대로', () => {
    expect(orderBySuggestion(items, suggestions, 'items')).toEqual(items)
    expect(orderBySuggestion(items, new Map(), 'lowFirst')).toEqual(items)
  })
})
