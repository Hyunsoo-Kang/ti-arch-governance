import { describe, expect, it } from 'vitest'
import {
  checkRelation,
  normalizeVersionNote,
  type RelationEdge,
  remapOnMerge,
} from './technology-relation.js'

const edges: RelationEdge[] = [
  { fromId: 'boot', toId: 'java', kind: 'runs_on' },
  { fromId: 'java', toId: 'jvm', kind: 'runs_on' },
]

const message = (fn: () => void) => {
  try {
    fn()
  } catch (error) {
    return (error as Error).message
  }
  return null
}

describe('checkRelation', () => {
  it('자기 자신·중복·순환을 막는다', () => {
    expect(message(() => checkRelation({ fromId: 'a', toId: 'a', kind: 'runs_on' }, edges))).toContain('자신')
    expect(message(() => checkRelation({ fromId: 'boot', toId: 'java', kind: 'runs_on' }, edges))).toContain(
      '이미',
    )
    expect(message(() => checkRelation({ fromId: 'jvm', toId: 'boot', kind: 'runs_on' }, edges))).toContain(
      '순환',
    )
  })

  it('다른 종류는 순환으로 보지 않는다', () => {
    expect(message(() => checkRelation({ fromId: 'jvm', toId: 'boot', kind: 'succeeds' }, edges))).toBeNull()
    expect(
      message(() => checkRelation({ fromId: 'boot', toId: 'java', kind: 'implements' }, edges)),
    ).toBeNull()
  })
})

describe('normalizeVersionNote', () => {
  it('공백을 정리하고 빈 값은 null, 100자 초과는 거부한다', () => {
    expect(normalizeVersionNote('  3.x는   Java 17 이상 ')).toBe('3.x는 Java 17 이상')
    expect(normalizeVersionNote('  ')).toBeNull()
    expect(message(() => normalizeVersionNote('가'.repeat(101)))).not.toBeNull()
  })
})

describe('remapOnMerge', () => {
  it('병합되는 기술의 관계를 남는 기술로 옮기고 자기·중복 관계는 지운다', () => {
    const relations = [
      { id: '1', fromId: 'nodejs', toId: 'v8', kind: 'runs_on' as const },
      { id: '2', fromId: 'node', toId: 'v8', kind: 'runs_on' as const },
      { id: '3', fromId: 'nest', toId: 'node', kind: 'runs_on' as const },
      { id: '4', fromId: 'node', toId: 'nodejs', kind: 'succeeds' as const },
    ]
    expect(remapOnMerge(relations, 'node', 'nodejs')).toEqual({
      update: [{ id: '3', fromId: 'nest', toId: 'nodejs' }],
      remove: ['2', '4'],
    })
  })
})
