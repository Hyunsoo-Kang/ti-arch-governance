import { describe, expect, it } from 'vitest'
import { blankItem, replacementCandidates, specsOf, suggestionsFor } from './draft-item'

const rel = (kind: 'runs_on' | 'succeeds', direction: 'in' | 'out', id: string) => ({
  kind,
  direction,
  technology: { id, name: id.toUpperCase() },
  versionNote: null,
})

describe('suggestionsFor', () => {
  it('유효 항목에 없는 동작 기반만 제안하고, 퇴출 중인 항목은 제안하지 않는다', () => {
    const item = blankItem({
      relations: [rel('runs_on', 'out', 'jvm'), rel('runs_on', 'out', 'os')] as never,
    })
    expect(suggestionsFor(item, new Set(['os'])).map((s) => s.id)).toEqual(['jvm'])
    expect(suggestionsFor({ ...item, level: 'sunset' }, new Set())).toEqual([])
  })
})

describe('replacementCandidates', () => {
  it('번호 있는 권장 항목만, 후속 기술을 앞에 둔다', () => {
    const item = blankItem({ key: 'me', level: 'sunset', relations: [rel('succeeds', 'in', 'b')] as never })
    const a = blankItem({ key: 'a', no: 1, technologyId: 'a' })
    const b = blankItem({ key: 'b', no: 2, technologyId: 'b' })
    const draft = blankItem({ key: 'c', technologyId: 'c' })
    const banned = blankItem({ key: 'd', no: 3, technologyId: 'd', level: 'prohibited' })
    expect(replacementCandidates(item, [item, a, b, draft, banned]).candidates.map((c) => c.key)).toEqual([
      'b',
      'a',
    ])
  })
})

describe('specsOf', () => {
  it('빈 자유 스펙은 뺀다', () => {
    const item = blankItem({
      customSpecs: [
        { id: '1', label: ' 메모 ', value: ' 값 ' },
        { id: '2', label: '', value: 'x' },
      ],
    })
    expect(specsOf(item, [])).toEqual([{ key: null, label: '메모', value: '값' }])
  })
})
