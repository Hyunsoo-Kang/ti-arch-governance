import { describe, expect, it } from 'vitest'
import { classifyToken, readableTokens } from './proposal.js'
import {
  affectedSections,
  applyLabel,
  cleanSuggestions,
  compareReleases,
  confirmedBlock,
  followupInstruction,
  type ItemStatus,
  kindOfKey,
  pending,
  releaseAppendix,
  releaseWarnings,
  warningTotal,
} from './proposal-followup.js'

const outline = {
  assumptions: [
    { key: 'A-1', statement: 'CSP는 고객이 지정한다' },
    { key: 'A-2', statement: '데이터 총량 40TB 이하' },
  ],
  questions: [{ key: 'Q-1', question: 'DR 목표 RTO는?', affects: ['availability', 'nope'] }],
}

const state = (
  status: ItemStatus,
  content: string | null,
  appliedStatus: ItemStatus,
  appliedContent: string | null,
) => ({
  status,
  content,
  appliedStatus,
  appliedContent,
})

describe('반영 대기', () => {
  it.each([
    ['미확인 → 확인됨은 본문을 안 바꾼다', state('confirmed', null, 'open', null), false],
    ['미확인 → 바뀜은 대기', state('changed', '50TB', 'open', null), true],
    ['바뀜 반영 뒤 내용만 바꿔도 대기', state('changed', '60TB', 'changed', '50TB'), true],
    ['바뀜 반영 뒤 같은 상태·내용이면 끝', state('changed', '50TB', 'changed', '50TB'), false],
    ['바뀜 → 확인됨으로 되돌리면 원래대로 다시 써야 한다', state('confirmed', null, 'changed', '50TB'), true],
    ['미답 → 해당 없음은 본문을 안 바꾼다', state('dropped', null, 'open', null), false],
    ['답함은 대기', state('answered', '4시간', 'open', null), true],
  ])('%s', (_, item, expected) => {
    expect(pending(item)).toBe(expected)
  })
})

describe('영향 장', () => {
  const sections = [
    { key: 'overview', body: '개요 ⟦가정 A-1⟧ 그리고 ⟦가정 A-2⟧' },
    { key: 'data', body: '40TB 기준 ⟦가정 A-2⟧' },
    { key: 'availability', body: 'DR 구성' },
  ]
  it('가정은 본문 토큰으로, 질문은 affects 중 실제 장만', () => {
    expect(affectedSections('A-2', outline, sections)).toEqual(['overview', 'data'])
    expect(affectedSections('A-1', outline, sections)).toEqual(['overview'])
    expect(affectedSections('Q-1', outline, sections)).toEqual(['availability'])
    expect(affectedSections('A-9', outline, sections)).toEqual([])
  })

  it('항목 키 종류', () => {
    expect([kindOfKey('A-3'), kindOfKey('Q-10'), kindOfKey('D-1')]).toEqual(['assumption', 'question', null])
  })
})

describe('지시문·확정 사항', () => {
  const items = [
    { key: 'A-1', status: 'confirmed' as const, content: null },
    { key: 'A-2', status: 'changed' as const, content: '60TB' },
    { key: 'Q-1', status: 'answered' as const, content: 'RTO 4시간' },
  ]
  it('확정 사항은 정한 항목만, 없으면 빈다', () => {
    const block = confirmedBlock(outline, [...items, { key: 'A-9', status: 'open', content: null }])
    expect(block).toContain('A-1 확인됨')
    expect(block).toContain('A-2 바뀜: 원래 "데이터 총량 40TB 이하" → 고객 답 "60TB"')
    expect(block).toContain('⟦확인 Q-1⟧')
    expect(block).not.toContain('A-9')
    expect(confirmedBlock(outline, [{ key: 'A-1', status: 'open', content: null }])).toBe('')
  })

  it('반영 지시문은 걸린 항목과 사람 지시, 저장 표시는 500자', () => {
    const text = followupInstruction(outline, items.slice(1, 2), '용량 표도 고친다')
    expect(text).toContain('60TB')
    expect(text).toContain('추가 지시: 용량 표도 고친다')
    expect(applyLabel(['A-2', 'Q-1'], null)).toBe('팔로업 반영: A-2, Q-1')
    expect(applyLabel(['A-1'], 'x'.repeat(600))).toHaveLength(500)
  })
})

describe('확인 토큰', () => {
  it('⟦확인 Q-n⟧은 고객 답 토큰, 내보내기는 읽는 꼴', () => {
    expect(classifyToken('확인 Q-2')).toEqual({ kind: 'answer', key: 'Q-2' })
    expect(readableTokens('RTO 4시간 ⟦확인 Q-2⟧')).toBe('RTO 4시간 (고객 확인 Q-2)')
  })
})

describe('확정판', () => {
  it('경고 수', () => {
    const w = releaseWarnings({
      items: [
        { kind: 'assumption', status: 'open' },
        { kind: 'assumption', status: 'confirmed' },
        { kind: 'question', status: 'open' },
      ],
      matrix: [
        { requirementId: 'R-1', title: '', status: 'unmet', sectionKey: null, note: '' },
        { requirementId: 'R-2', title: '', status: 'met', sectionKey: 'data', note: '' },
      ],
      findings: [
        {
          key: 'F-1',
          kind: 'baseline_conflict',
          sectionKey: 'data',
          quote: null,
          message: '',
          citation: null,
        },
        { key: 'F-2', kind: 'uncovered', sectionKey: null, quote: null, message: '', citation: null },
      ],
      failedSections: 1,
    })
    expect(w).toEqual({ openAssumptions: 1, openQuestions: 1, unmet: 1, conflicts: 1, failedSections: 1 })
    expect(warningTotal(w)).toBe(5)
  })

  it('판 비교: 장 판·항목·추적표 변화만', () => {
    const row = (status: 'met' | 'unmet') => ({
      requirementId: 'R-1',
      title: '성능',
      status,
      sectionKey: null,
      note: '',
    })
    const result = compareReleases(
      {
        sections: [
          { id: 's1', key: 'data', title: '데이터', revision: 1 },
          { id: 's2', key: 'ops', title: '운영', revision: 1 },
        ],
        items: [
          { key: 'A-1', kind: 'assumption', status: 'open', content: null, documentId: null, note: null },
        ],
        matrix: [row('unmet')],
      },
      {
        sections: [
          { id: 's3', key: 'data', title: '데이터', revision: 2 },
          { id: 's2', key: 'ops', title: '운영', revision: 1 },
        ],
        items: [
          {
            key: 'A-1',
            kind: 'assumption',
            status: 'changed',
            content: '60TB',
            documentId: null,
            note: null,
          },
        ],
        matrix: [row('met')],
      },
    )
    expect(result.sections).toEqual([
      { key: 'data', title: '데이터', from: 1, to: 2, changed: true },
      { key: 'ops', title: '운영', from: 1, to: 1, changed: false },
    ])
    expect(result.items).toEqual([{ key: 'A-1', from: 'open', to: 'changed', contentChanged: true }])
    expect(result.matrix).toEqual([{ requirementId: 'R-1', title: '성능', from: 'unmet', to: 'met' }])
  })

  it('부록은 가정·질문 표, 근거 문서 이름', () => {
    const text = releaseAppendix(
      outline,
      [{ key: 'A-2', kind: 'assumption', status: 'changed', content: '60TB', documentId: 'd1', note: null }],
      (id) => (id === 'd1' ? '1차 미팅 회의록' : null),
    )
    expect(text).toContain('| A-1 | CSP는 고객이 지정한다 | 미확인 |')
    expect(text).toContain('| A-2 | 데이터 총량 40TB 이하 | 바뀜 | 60TB (근거: 1차 미팅 회의록) |')
    expect(text).toContain('| Q-1 | DR 목표 RTO는? | 미확인 |')
  })
})

describe('회의록 후보 정리', () => {
  it('없는·정한 항목, 종류가 안 맞는 상태, 내용 없음은 버리고 없는 쪽은 뺀다', () => {
    const open = new Set(['A-1', 'Q-1'])
    const cleaned = cleanSuggestions(
      [
        { key: 'A-1', status: 'changed', content: '고객 클라우드', page: 99, quote: '…' },
        { key: 'A-1', status: 'confirmed', quote: '중복' },
        { key: 'Q-1', status: 'confirmed', quote: '질문에 확인됨은 없다' },
        { key: 'A-2', status: 'confirmed', quote: '이미 정함' },
        { key: 'Q-1', status: 'answered', quote: '내용 없음' },
      ],
      open,
      10,
    )
    expect(cleaned).toEqual([{ key: 'A-1', status: 'changed', content: '고객 클라우드', quote: '…' }])
  })
})
