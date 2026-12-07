import { describe, expect, it } from 'vitest'
import { chatExamples, pickRandom } from './pick'

const fixed = () => 0

describe('pickRandom', () => {
  it('겹치지 않게 n개, 짧으면 있는 만큼', () => {
    expect(pickRandom(['a', 'b', 'c'], 2, fixed)).toEqual(['a', 'b'])
    expect(pickRandom(['a'], 3)).toEqual(['a'])
    expect(new Set(pickRandom(['a', 'b', 'c', 'd'], 4)).size).toBe(4)
  })
})

describe('chatExamples (047 AI 예시)', () => {
  const samples = {
    chatGeneral: ['g1', 'g2', 'g3'],
    chatArtifact: ['a1', 'a2', 'a3'],
    chatProject: [],
    chatSystem: ['s1'],
    chatAdvice: ['v1', 'v2'],
  }
  it('보고 있는 화면 질문 둘 + 일반 질문', () => {
    expect(chatExamples(samples, 'advice', 3, fixed)).toEqual(['v1', 'v2', 'g1'])
    expect(chatExamples(samples, 'system', 3, fixed)).toEqual(['s1', 'g1', 'g2'])
  })
  it('맥락이 없거나 그 칸이 비면 일반 질문으로 채운다', () => {
    expect(chatExamples(samples, undefined, 3, fixed)).toEqual(['g1', 'g2', 'g3'])
    expect(chatExamples(samples, 'project', 2, fixed)).toEqual(['g1', 'g2'])
  })
})
