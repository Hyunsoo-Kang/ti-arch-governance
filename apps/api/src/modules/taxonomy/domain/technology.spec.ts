import { describe, expect, it } from 'vitest'
import { DomainError } from '../../../shared/errors/domain-error.js'
import {
  checkAliases,
  checkMerge,
  checkTechName,
  normalizeTechName,
  resolveTech,
  type TechState,
} from './technology.js'

const codeOf = (fn: () => unknown) => {
  try {
    fn()
    return null
  } catch (error) {
    return error instanceof DomainError ? error.code : String(error)
  }
}

describe('기술 이름 (data-model Technology.normalizedName)', () => {
  it('대소문자·공백·하이픈·점을 무시한다', () => {
    expect(normalizeTechName('Node.js')).toBe(normalizeTechName('NodeJS'))
    expect(normalizeTechName('Spring Boot')).toBe(normalizeTechName('spring-boot'))
    expect(normalizeTechName('C#')).not.toBe(normalizeTechName('C'))
  })

  it('이름은 1~120자이며 공백을 정리한다', () => {
    expect(checkTechName('  Postgre   SQL ')).toEqual({ name: 'Postgre SQL', normalized: 'postgresql' })
    expect(codeOf(() => checkTechName('   '))).toBe('validation')
    expect(codeOf(() => checkTechName('...'))).toBe('validation')
    expect(codeOf(() => checkTechName('a'.repeat(121)))).toBe('validation')
  })
})

describe('별칭 (Technology.aliases, Technology.normalizedAliases)', () => {
  it('이름과 같거나 서로 겹치는 별칭은 하나만 남긴다', () => {
    expect(checkAliases(['Postgres', 'postgres', 'PostgreSQL', ' '], 'postgresql')).toEqual({
      aliases: ['Postgres'],
      normalized: ['postgres'],
    })
  })

  it('별칭은 최대 10개, 각 60자다', () => {
    expect(
      codeOf(() =>
        checkAliases(
          Array.from({ length: 11 }, (_, i) => `별칭${i}`),
          'x',
        ),
      ),
    ).toBe('validation')
    expect(codeOf(() => checkAliases(['a'.repeat(61)], 'x'))).toBe('validation')
  })
})

describe('병합 (Technology.mergedIntoId)', () => {
  it('자기 자신·이미 병합된 기술로는 병합할 수 없다', () => {
    expect(codeOf(() => checkMerge({ id: 'a', mergedIntoId: null }, { id: 'a', mergedIntoId: null }))).toBe(
      'conflict',
    )
    expect(codeOf(() => checkMerge({ id: 'a', mergedIntoId: null }, { id: 'b', mergedIntoId: 'c' }))).toBe(
      'conflict',
    )
    expect(
      codeOf(() => checkMerge({ id: 'a', mergedIntoId: null }, { id: 'b', mergedIntoId: null })),
    ).toBeNull()
  })

  it('병합된 기술은 남는 기술로 해석한다', () => {
    const b: TechState = { id: 'b', mergedIntoId: null }
    const a: TechState = { id: 'a', mergedIntoId: 'b' }
    const byId = new Map<string, TechState>([
      ['a', a],
      ['b', b],
    ])
    expect(resolveTech(a, byId)).toBe(b)
    expect(resolveTech(b, byId)).toBe(b)
  })
})
