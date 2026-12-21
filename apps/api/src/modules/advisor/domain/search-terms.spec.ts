import { describe, expect, it } from 'vitest'
import { expandWords, relevance, splitWords } from './search-terms.js'

describe('검색 낱말 (070 FR-003)', () => {
  it('두 글자 이상 앞 6개, 대소문자만 다른 것은 하나', () => {
    expect(splitWords('  Kafka kafka  와 중복 처리 하나 둘둘 셋셋 넷넷 ')).toEqual([
      'Kafka',
      '중복',
      '처리',
      '하나',
      '둘둘',
      '셋셋',
    ])
    expect(splitWords(' 가 ')).toEqual([])
  })
})

describe('별칭으로 넓히기 (070 FR-008)', () => {
  const tech = new Map([['K8s', ['Kubernetes', 'K8s', '쿠버네티스']]])
  it('낱말 하나에 이름을 모은다', () => {
    expect(expandWords(['K8s', '버전'], [tech])).toEqual([['K8s', 'Kubernetes', '쿠버네티스'], ['버전']])
  })
  it('같은 뜻의 낱말은 한 번만 센다', () => {
    expect(expandWords(['K8s', 'kubernetes', '쿠버네티스'], [tech])).toHaveLength(1)
  })
  it('여러 목록에서 맞으면 모두 모은다', () => {
    const system = new Map([['K8s', ['컨테이너관리시스템']]])
    expect(expandWords(['K8s'], [tech, system])[0]).toContain('컨테이너관리시스템')
  })
  it('별칭으로 더한 두 글자 영문은 빼고, 직접 쓴 낱말은 남긴다', () => {
    const js = new Map([
      ['JavaScript', ['JavaScript', 'JS']],
      ['JS', ['JavaScript', 'JS']],
    ])
    expect(expandWords(['JavaScript'], [js])).toEqual([['JavaScript']])
    expect(expandWords(['JS'], [js])).toEqual([['JS', 'JavaScript']])
  })
})

describe('관련도 점수 (070 FR-001)', () => {
  const title = { title: true, text: true }
  const text = { title: false, text: true }
  const none = { title: false, text: false }
  it('제목 3점, 다른 곳 1점, 낱말마다 더한다', () => {
    expect(relevance([title, text, none])).toBe(4)
    expect(relevance([none])).toBe(0)
  })
  it('많은 낱말이 맞을수록, 제목에 맞을수록 높다', () => {
    expect(relevance([text, text])).toBeGreaterThan(relevance([text, none]))
    expect(relevance([title, none])).toBeGreaterThan(relevance([text, none]))
  })
})
